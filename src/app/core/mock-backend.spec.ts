import { ApiError, MockBackend } from './mock-backend';
import { ShipmentInput } from './models';
import { MemoryShipmentStorage } from './storage';

const NOW = new Date('2026-12-11T12:00:00-03:00').getTime();

const input = (over: Partial<ShipmentInput> = {}): ShipmentInput => ({
  recipient: 'Maria Silva',
  sender: 'Loja Aurora',
  origin: { cep: '01310-100', city: 'São Paulo', state: 'SP' },
  destination: { cep: '80010-000', city: 'Curitiba', state: 'PR' },
  service: 'padrao',
  weightKg: 2,
  ...over,
});

describe('MockBackend', () => {
  let storage: MemoryShipmentStorage;
  let backend: MockBackend;

  beforeEach(() => {
    storage = new MemoryShipmentStorage();
    backend = new MockBackend(storage, () => NOW);
  });

  it('inicia com dados de exemplo', () => {
    expect(backend.shipments.length).toBe(24);
    expect(backend.shipments.every((s) => /^NX\d{9}BR$/.test(s.code))).toBe(true);
  });

  it('gera eventos em ordem cronológica e sem datas futuras', () => {
    for (const s of backend.shipments) {
      const times = s.events.map((e) => Date.parse(e.at));
      expect(times.every((t, i) => i === 0 || t > times[i - 1])).toBe(true);
      expect(times.every((t) => t <= NOW)).toBe(true);
      expect(s.events[s.events.length - 1].status).toBe(s.status);
    }
  });

  it('filtra por status, modalidade e busca', () => {
    const delivered = backend.list({ status: 'entregue' });
    expect(delivered.length).toBeGreaterThan(0);
    expect(delivered.every((s) => s.status === 'entregue')).toBe(true);

    const express = backend.list({ service: 'expresso' });
    expect(express.every((s) => s.service === 'expresso')).toBe(true);

    const first = backend.shipments[0];
    expect(backend.list({ q: first.code.toLowerCase() }).map((s) => s.id)).toContain(first.id);
    expect(backend.list({ q: 'inexistente-xyz' })).toEqual([]);
  });

  it('busca ignora acentos no nome do destinatário e cidade', () => {
    const target = backend.shipments.find((s) => s.recipient === 'Sérgio Moreira')!;
    expect(backend.list({ q: 'sergio' }).map((s) => s.id)).toContain(target.id);
  });

  it('ordena da postagem mais recente para a mais antiga', () => {
    const list = backend.list();
    expect(list.every((s, i) => i === 0 || list[i - 1].postedAt >= s.postedAt)).toBe(true);
  });

  describe('create', () => {
    it('cria remessa com código gerado, status postado e evento inicial', () => {
      const created = backend.create(input());
      expect(created.code).toMatch(/^NX\d{9}BR$/);
      expect(created.status).toBe('postado');
      expect(created.events).toHaveLength(1);
      expect(created.origin.cep).toBe('01310100');
      expect(Date.parse(created.estimatedDelivery)).toBeGreaterThan(NOW);
      expect(backend.shipments[0].id).toBe(created.id);
    });

    it('aceita código informado e normaliza', () => {
      expect(backend.create(input({ code: 'ab123456789br' })).code).toBe('AB123456789BR');
    });

    it('rejeita código duplicado', () => {
      const existing = backend.shipments[0].code;
      expect(() => backend.create(input({ code: existing }))).toThrowError(ApiError);
      try {
        backend.create(input({ code: existing }));
      } catch (e) {
        expect((e as ApiError).status).toBe(409);
      }
    });

    it('valida CEP, código, peso e destinatário', () => {
      expect(() => backend.create(input({ destination: { cep: '123', city: 'X', state: 'PR' } }))).toThrow(/CEP de destino/);
      expect(() => backend.create(input({ code: 'INVALIDO' }))).toThrow(/Código/);
      expect(() => backend.create(input({ weightKg: 50 }))).toThrow(/Peso/);
      expect(() => backend.create(input({ recipient: 'A' }))).toThrow(/destinatário/);
    });
  });

  describe('atualização de status', () => {
    const byStatus = (status: string) => backend.shipments.find((s) => s.status === status)!;

    it('avança pelo fluxo normal', () => {
      const s = byStatus('postado');
      expect(backend.advance(s.id).status).toBe('em_transito');
      expect(backend.advance(s.id).status).toBe('saiu_para_entrega');
      const delivered = backend.advance(s.id);
      expect(delivered.status).toBe('entregue');
      expect(delivered.deliveredAt).not.toBeNull();
      expect(delivered.events[delivered.events.length - 1].status).toBe('entregue');
    });

    it('não avança remessa entregue', () => {
      expect(() => backend.advance(byStatus('entregue').id)).toThrow(/entregue/);
    });

    it('resolve ocorrência voltando para em trânsito', () => {
      const s = byStatus('ocorrencia');
      expect(backend.advance(s.id).status).toBe('em_transito');
    });

    it('permite registrar ocorrência manualmente', () => {
      const s = byStatus('em_transito');
      const updated = backend.updateStatus(s.id, { status: 'ocorrencia', description: 'Endereço não localizado' });
      expect(updated.status).toBe('ocorrencia');
      expect(updated.events[updated.events.length - 1].description).toBe('Endereço não localizado');
    });

    it('bloqueia transições inválidas', () => {
      const s = byStatus('postado');
      expect(() => backend.updateStatus(s.id, { status: 'entregue' })).toThrow(/Não é possível/);
    });

    it('retorna 404 para remessa inexistente', () => {
      try {
        backend.find('nao-existe');
      } catch (e) {
        expect((e as ApiError).status).toBe(404);
      }
    });
  });

  describe('rastreio público', () => {
    it('encontra pelo código, ignorando caixa e espaços', () => {
      const s = backend.shipments[3];
      const result = backend.handle('GET', `/api/track/${s.code.toLowerCase()}`, new URLSearchParams(), null);
      expect((result.body as { id: string }).id).toBe(s.id);
    });

    it('retorna 400 para código inválido e 404 para não encontrado', () => {
      expect(() => backend.handle('GET', '/api/track/ABC', new URLSearchParams(), null)).toThrow(/inválido/);
      expect(() => backend.handle('GET', '/api/track/ZZ000000000ZZ', new URLSearchParams(), null)).toThrow(/Nenhuma/);
    });
  });

  describe('persistência e rotas', () => {
    it('persiste alterações e recarrega do storage', () => {
      const created = backend.create(input());
      const reloaded = new MockBackend(storage, () => NOW);
      expect(reloaded.shipments.some((s) => s.id === created.id)).toBe(true);
    });

    it('exclui remessa', () => {
      const id = backend.shipments[0].id;
      const result = backend.handle('DELETE', `/api/shipments/${id}`, new URLSearchParams(), null);
      expect(result.status).toBe(204);
      expect(backend.shipments.some((s) => s.id === id)).toBe(false);
    });

    it('restaura os dados de exemplo', () => {
      backend.create(input());
      backend.handle('POST', '/api/reset', new URLSearchParams(), null);
      expect(backend.shipments.length).toBe(24);
    });

    it('responde 404 e 405 para rotas inválidas', () => {
      expect(() => backend.handle('GET', '/api/nada', new URLSearchParams(), null)).toThrow(/não encontrado/);
      expect(() => backend.handle('PATCH', '/api/shipments', new URLSearchParams(), null)).toThrow(/não permitido/);
    });

    it('lista com query params', () => {
      const result = backend.handle('GET', '/api/shipments', new URLSearchParams('status=postado'), null);
      expect((result.body as { status: string }[]).every((s) => s.status === 'postado')).toBe(true);
    });
  });
});
