import { estimateDeliveryDate } from './deadline';
import {
  ALL_STATUSES,
  NEXT_STATUSES,
  SERVICE_LABELS,
  Shipment,
  ShipmentInput,
  ShipmentStatus,
  StatusUpdate,
  TrackingEvent,
} from './models';
import { EVENT_DESCRIPTIONS, buildSeed } from './seed';
import { MemoryShipmentStorage, ShipmentStorage } from './storage';
import { isValidCep, isValidTrackingCode, normalizeCode, onlyDigits } from './validators';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export interface ApiResult {
  status: number;
  body: unknown;
}

export interface ShipmentQuery {
  q?: string;
  status?: string;
  service?: string;
}

const stripAccents = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * Backend simulado em memória, persistido via `ShipmentStorage` (localStorage no navegador).
 * Classe pura, sem Angular, para facilitar os testes; o interceptor HTTP apenas traduz
 * requisições em chamadas a `handle`.
 */
export class MockBackend {
  shipments: Shipment[];
  private seq = 1;

  constructor(
    private readonly storage: ShipmentStorage = new MemoryShipmentStorage(),
    private readonly now: () => number = Date.now,
  ) {
    this.shipments = storage.load() ?? buildSeed(this.now());
  }

  handle(method: string, path: string, query: URLSearchParams, body: unknown): ApiResult {
    const [resource, idOrCode, action] = path.replace(/^\/api\//, '').split('/').filter(Boolean);

    if (resource === 'shipments') return this.shipmentsRoute(method, idOrCode, action, query, body);
    if (resource === 'track' && method === 'GET' && idOrCode) return this.track(idOrCode);
    if (resource === 'reset' && method === 'POST') return this.reset();
    throw new ApiError(404, 'Recurso não encontrado');
  }

  // ---------- Rotas ----------

  private shipmentsRoute(
    method: string,
    id: string | undefined,
    action: string | undefined,
    query: URLSearchParams,
    body: unknown,
  ): ApiResult {
    if (method === 'GET' && !id) {
      return {
        status: 200,
        body: this.list({
          q: query.get('q') ?? undefined,
          status: query.get('status') ?? undefined,
          service: query.get('service') ?? undefined,
        }),
      };
    }
    if (method === 'GET' && id && !action) return { status: 200, body: this.find(id) };
    if (method === 'POST' && !id) return { status: 201, body: this.create(body as ShipmentInput) };
    if (method === 'POST' && id && action === 'advance') return { status: 200, body: this.advance(id) };
    if (method === 'POST' && id && action === 'status')
      return { status: 200, body: this.updateStatus(id, body as StatusUpdate) };
    if (method === 'DELETE' && id) {
      this.find(id);
      this.shipments = this.shipments.filter((s) => s.id !== id);
      this.persist();
      return { status: 204, body: null };
    }
    throw new ApiError(405, 'Método não permitido');
  }

  private track(code: string): ApiResult {
    const normalized = normalizeCode(decodeURIComponent(code));
    if (!isValidTrackingCode(normalized)) throw new ApiError(400, 'Código de rastreio inválido');
    const found = this.shipments.find((s) => s.code === normalized);
    if (!found) throw new ApiError(404, 'Nenhuma encomenda encontrada para este código');
    return { status: 200, body: found };
  }

  private reset(): ApiResult {
    this.storage.clear();
    this.shipments = buildSeed(this.now());
    this.persist();
    return { status: 200, body: this.shipments };
  }

  // ---------- Regras ----------

  list(filter: ShipmentQuery = {}): Shipment[] {
    const q = stripAccents((filter.q ?? '').trim());
    const qCode = normalizeCode(filter.q ?? '');
    return this.shipments
      .filter((s) => {
        if (filter.status && ALL_STATUSES.includes(filter.status as ShipmentStatus) && s.status !== filter.status)
          return false;
        if (filter.service && Object.keys(SERVICE_LABELS).includes(filter.service) && s.service !== filter.service)
          return false;
        if (!q) return true;
        return (
          (qCode.length > 0 && s.code.includes(qCode)) ||
          stripAccents(s.recipient).includes(q) ||
          stripAccents(s.destination.city).includes(q)
        );
      })
      .sort((a, b) => b.postedAt.localeCompare(a.postedAt));
  }

  find(id: string): Shipment {
    const found = this.shipments.find((s) => s.id === id);
    if (!found) throw new ApiError(404, 'Remessa não encontrada');
    return found;
  }

  create(input: ShipmentInput): Shipment {
    if (!input || typeof input !== 'object') throw new ApiError(400, 'Dados inválidos');
    const recipient = (input.recipient ?? '').trim();
    const sender = (input.sender ?? '').trim();
    if (recipient.length < 3) throw new ApiError(422, 'Informe o nome do destinatário');
    if (!sender) throw new ApiError(422, 'Informe o remetente');
    if (!isValidCep(input.origin?.cep)) throw new ApiError(422, 'CEP de origem inválido');
    if (!isValidCep(input.destination?.cep)) throw new ApiError(422, 'CEP de destino inválido');
    if (!SERVICE_LABELS[input.service]) throw new ApiError(422, 'Modalidade inválida');
    const weight = Number(input.weightKg);
    if (!(weight >= 0.1 && weight <= 30)) throw new ApiError(422, 'Peso deve estar entre 0,1 e 30 kg');

    let code = input.code ? normalizeCode(input.code) : this.generateCode();
    if (!isValidTrackingCode(code)) throw new ApiError(422, 'Código de rastreio inválido');
    if (this.shipments.some((s) => s.code === code)) throw new ApiError(409, 'Já existe uma remessa com este código');
    code = code.toUpperCase();

    const postedAt = new Date(this.now());
    const originCep = onlyDigits(input.origin.cep);
    const destinationCep = onlyDigits(input.destination.cep);
    const shipment: Shipment = {
      id: `s${postedAt.getTime().toString(36)}${this.seq++}`,
      code,
      recipient,
      sender,
      origin: { cep: originCep, city: input.origin.city?.trim() ?? '', state: input.origin.state?.toUpperCase() ?? '' },
      destination: {
        cep: destinationCep,
        city: input.destination.city?.trim() ?? '',
        state: input.destination.state?.toUpperCase() ?? '',
      },
      service: input.service,
      weightKg: Math.round(weight * 10) / 10,
      status: 'postado',
      postedAt: postedAt.toISOString(),
      estimatedDelivery: estimateDeliveryDate(postedAt, input.service, originCep, destinationCep).toISOString(),
      deliveredAt: null,
      events: [],
    };
    shipment.events.push(
      this.event(shipment, 'postado', `Agência dos Correios - ${shipment.origin.city}/${shipment.origin.state}`),
    );
    this.shipments = [shipment, ...this.shipments];
    this.persist();
    return shipment;
  }

  /** Simula a próxima atualização automática do rastreio. */
  advance(id: string): Shipment {
    const shipment = this.find(id);
    const options = NEXT_STATUSES[shipment.status];
    if (options.length === 0) throw new ApiError(409, 'Esta remessa já foi entregue');
    // Uma ocorrência é resolvida e volta ao fluxo; nos demais casos segue o fluxo normal
    return this.updateStatus(id, { status: options[0] });
  }

  updateStatus(id: string, update: StatusUpdate): Shipment {
    const shipment = this.find(id);
    if (!update || !ALL_STATUSES.includes(update.status)) throw new ApiError(422, 'Status inválido');
    const allowed = NEXT_STATUSES[shipment.status];
    if (!allowed.includes(update.status)) {
      throw new ApiError(
        409,
        allowed.length === 0
          ? 'Esta remessa já foi entregue'
          : `Não é possível mudar de "${shipment.status}" para "${update.status}"`,
      );
    }
    const location = update.location?.trim() || this.defaultLocation(shipment, update.status);
    const description = update.description?.trim() || EVENT_DESCRIPTIONS[update.status];
    shipment.status = update.status;
    shipment.events = [...shipment.events, this.event(shipment, update.status, location, description)];
    if (update.status === 'entregue') shipment.deliveredAt = shipment.events[shipment.events.length - 1].at;
    this.persist();
    return shipment;
  }

  private defaultLocation(s: Shipment, status: ShipmentStatus): string {
    const dest = `${s.destination.city}/${s.destination.state}`;
    if (status === 'em_transito') return `Centro de distribuição - ${s.origin.state}`;
    if (status === 'postado') return `${s.origin.city}/${s.origin.state}`;
    return `Unidade de distribuição - ${dest}`;
  }

  private event(s: Shipment, status: ShipmentStatus, location: string, description = EVENT_DESCRIPTIONS[status]): TrackingEvent {
    return {
      id: `${s.code}-${s.events.length + 1}-${this.now()}`,
      status,
      description,
      location,
      at: new Date(this.now()).toISOString(),
    };
  }

  generateCode(): string {
    let code: string;
    do {
      code = `NX${String(Math.floor(100000000 + Math.random() * 899999999))}BR`;
    } while (this.shipments.some((s) => s.code === code));
    return code;
  }

  private persist() {
    this.storage.save(this.shipments);
  }
}
