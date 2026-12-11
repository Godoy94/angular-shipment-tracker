import { addBusinessDays, endOfDay, estimateDeliveryDate } from './deadline';
import { ServiceType, Shipment, ShipmentStatus, TrackingEvent } from './models';

/** Gerador pseudoaleatório determinístico (mulberry32). */
function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CITIES: { city: string; state: string; cep: string }[] = [
  { city: 'São Paulo', state: 'SP', cep: '01310100' },
  { city: 'Campinas', state: 'SP', cep: '13010111' },
  { city: 'Rio de Janeiro', state: 'RJ', cep: '20040020' },
  { city: 'Belo Horizonte', state: 'MG', cep: '30130010' },
  { city: 'Curitiba', state: 'PR', cep: '80010000' },
  { city: 'Porto Alegre', state: 'RS', cep: '90010150' },
  { city: 'Salvador', state: 'BA', cep: '40020000' },
  { city: 'Recife', state: 'PE', cep: '50010000' },
  { city: 'Fortaleza', state: 'CE', cep: '60025060' },
  { city: 'Manaus', state: 'AM', cep: '69005040' },
  { city: 'Belém', state: 'PA', cep: '66010000' },
  { city: 'Goiânia', state: 'GO', cep: '74003010' },
  { city: 'Brasília', state: 'DF', cep: '70040902' },
  { city: 'Florianópolis', state: 'SC', cep: '88010000' },
];

const RECIPIENTS = [
  'Ana Souza', 'Bruno Lima', 'Carla Mendes', 'Diego Alves', 'Eduarda Rocha', 'Felipe Castro', 'Gabriela Nunes',
  'Henrique Dias', 'Isabela Martins', 'João Pereira', 'Karina Teixeira', 'Lucas Barros', 'Mariana Costa',
  'Nicolas Ribeiro', 'Olívia Fernandes', 'Paulo Cardoso', 'Rafaela Gomes', 'Sérgio Moreira',
];

const SENDERS = ['Loja Aurora', 'TechParts Brasil', 'Livraria Horizonte', 'Farmácia Bem-Estar', 'Moda & Cia'];

const SERVICES: ServiceType[] = ['expresso', 'padrao', 'economico'];

const HUBS = ['Centro de distribuição de Cajamar - SP', 'Centro de triagem de Campinas - SP'];

export const EVENT_DESCRIPTIONS: Record<ShipmentStatus, string> = {
  postado: 'Objeto postado',
  em_transito: 'Objeto em trânsito para a unidade de destino',
  saiu_para_entrega: 'Objeto saiu para entrega ao destinatário',
  entregue: 'Objeto entregue ao destinatário',
  ocorrencia: 'Tentativa de entrega não realizada: destinatário ausente',
};

const PLAN: ShipmentStatus[] = [
  'entregue', 'em_transito', 'entregue', 'saiu_para_entrega', 'postado', 'entregue', 'ocorrencia', 'em_transito',
  'entregue', 'entregue', 'saiu_para_entrega', 'em_transito', 'postado', 'entregue', 'ocorrencia', 'entregue',
  'em_transito', 'saiu_para_entrega', 'entregue', 'postado', 'entregue', 'em_transito', 'ocorrencia', 'entregue',
];

export function buildSeed(now = Date.now()): Shipment[] {
  const rand = rng(20261211);
  const pick = <T>(arr: T[]) => arr[Math.floor(rand() * arr.length)];

  return PLAN.map((finalStatus, i) => {
    const origin = i % 3 === 0 ? CITIES[1] : CITIES[0];
    let destination = pick(CITIES);
    if (destination.city === origin.city) destination = CITIES[(i + 5) % CITIES.length];
    const service = SERVICES[i % 3];
    const code = `NX${String(100000000 + Math.floor(rand() * 899999999))}BR`;

    // Postagens distribuídas nos últimos 16 dias
    const postedAt = new Date(now - (2 + Math.floor(rand() * 14)) * 86400000 - Math.floor(rand() * 8) * 3600000);
    postedAt.setMinutes(0, 0, 0);
    const estimated = estimateDeliveryDate(postedAt, service, origin.cep, destination.cep);

    const events: TrackingEvent[] = [];
    const push = (status: ShipmentStatus, location: string, description = EVENT_DESCRIPTIONS[status]) => {
      events.push({ id: `${code}-${events.length + 1}`, status, description, location, at: '' });
    };

    push('postado', `Agência dos Correios - ${origin.city}/${origin.state}`);

    const steps: ShipmentStatus[] = [];
    if (finalStatus !== 'postado') steps.push('em_transito');
    if (['saiu_para_entrega', 'entregue', 'ocorrencia'].includes(finalStatus))
      steps.push('saiu_para_entrega');
    if (finalStatus === 'entregue' || finalStatus === 'ocorrencia') steps.push(finalStatus);

    for (const step of steps) {
      const local = `${destination.city}/${destination.state}`;
      if (step === 'em_transito') {
        push('em_transito', pick(HUBS));
        if (rand() > 0.4) {
          push('em_transito', `Unidade de tratamento - ${local}`, 'Objeto encaminhado para a unidade de distribuição');
        }
      } else {
        push(step, `Unidade de distribuição - ${local}`);
      }
    }

    // Distribui os eventos entre a postagem e um momento anterior a "agora", em ordem crescente
    const isClosed = finalStatus === 'entregue';
    const endLimit = isClosed
      ? Math.min(now - 3600000, postedAt.getTime() + (2 + Math.floor(rand() * 6)) * 86400000)
      : now - (1 + Math.floor(rand() * 20)) * 3600000;
    const end = Math.max(endLimit, postedAt.getTime() + events.length * 2 * 3600000);
    const span = Math.min(end, now - 1800000) - postedAt.getTime();
    const gaps = events.slice(1).map(() => 0.6 + rand());
    const gapTotal = gaps.reduce((a, b) => a + b, 0) || 1;
    let t = postedAt.getTime();
    events[0].at = new Date(t).toISOString();
    gaps.forEach((g, idx) => {
      t += (span * g) / gapTotal;
      events[idx + 1].at = new Date(Math.min(t, now - 1800000)).toISOString();
    });

    // Alguns entregues com atraso: empurra a entrega para depois do prazo
    let deliveredAt: string | null = null;
    if (finalStatus === 'entregue') {
      const last = events[events.length - 1];
      if (i % 5 === 2) {
        const late = new Date(Math.min(now, addBusinessDays(estimated, 1 + (i % 3)).getTime() - 4 * 3600000));
        if (late > new Date(last.at) && late > estimated) last.at = late.toISOString();
      }
      deliveredAt = last.at;
    }

    return {
      id: `s${i + 1}`,
      code,
      recipient: RECIPIENTS[i % RECIPIENTS.length],
      sender: pick(SENDERS),
      origin: { cep: origin.cep, city: origin.city, state: origin.state },
      destination: { cep: destination.cep, city: destination.city, state: destination.state },
      service,
      weightKg: Math.round((0.3 + rand() * 12) * 10) / 10,
      status: finalStatus,
      postedAt: postedAt.toISOString(),
      estimatedDelivery: endOfDay(estimated).toISOString(),
      deliveredAt,
      events,
    } satisfies Shipment;
  });
}

