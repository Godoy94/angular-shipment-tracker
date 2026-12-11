import { DeadlineInfo, ServiceType, Shipment, SERVICE_DAYS } from './models';

const DAY_MS = 24 * 60 * 60 * 1000;

export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

export const isBusinessDay = (d: Date) => d.getDay() !== 0 && d.getDay() !== 6;

/** Soma dias úteis (pula sábados e domingos). */
export function addBusinessDays(date: Date, days: number): Date {
  const result = new Date(date);
  let added = 0;
  while (added < days) {
    result.setDate(result.getDate() + 1);
    if (isBusinessDay(result)) added++;
  }
  return result;
}

/** Conta dias úteis entre duas datas (exclusivo no início, inclusivo no fim). */
export function businessDaysBetween(from: Date, to: Date): number {
  const start = startOfDay(from);
  const end = startOfDay(to);
  if (end.getTime() === start.getTime()) return 0;
  const sign = end > start ? 1 : -1;
  const [a, b] = sign === 1 ? [start, end] : [end, start];
  let count = 0;
  const cursor = new Date(a);
  while (cursor < b) {
    cursor.setDate(cursor.getDate() + 1);
    if (isBusinessDay(cursor)) count++;
  }
  return count * sign;
}

/** Regiões (primeiro dígito do CEP) distantes do Sudeste somam dias ao prazo. */
export function estimateDeliveryDays(service: ServiceType, originCep: string, destinationCep: string): number {
  const region = (cep: string) => Number(cep.replace(/\D/g, '')[0] ?? 0);
  const distance = Math.abs(region(originCep) - region(destinationCep));
  const extra = distance >= 4 ? 3 : distance >= 2 ? 1 : 0;
  return SERVICE_DAYS[service] + extra;
}

export function estimateDeliveryDate(
  postedAt: Date,
  service: ServiceType,
  originCep: string,
  destinationCep: string,
): Date {
  return endOfDay(addBusinessDays(postedAt, estimateDeliveryDays(service, originCep, destinationCep)));
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Calcula a situação do prazo de uma remessa em relação a `now`. */
export function deadlineInfo(
  shipment: Pick<Shipment, 'status' | 'estimatedDelivery' | 'deliveredAt'>,
  now: Date = new Date(),
): DeadlineInfo {
  const due = new Date(shipment.estimatedDelivery);

  if (shipment.status === 'entregue' && shipment.deliveredAt) {
    const delivered = new Date(shipment.deliveredAt);
    if (delivered.getTime() <= due.getTime()) {
      return { state: 'entregue_no_prazo', delayDays: 0, remainingDays: 0, label: 'Entregue no prazo' };
    }
    const delayDays = Math.max(1, businessDaysBetween(due, delivered));
    return {
      state: 'entregue_com_atraso',
      delayDays,
      remainingDays: -delayDays,
      label: `Entregue com ${plural(delayDays, 'dia útil', 'dias úteis')} de atraso`,
    };
  }

  if (now.getTime() > due.getTime()) {
    const delayDays = Math.max(1, businessDaysBetween(due, now));
    return {
      state: 'atrasada',
      delayDays,
      remainingDays: -delayDays,
      label: `Atrasada há ${plural(delayDays, 'dia útil', 'dias úteis')}`,
    };
  }

  const remainingDays = businessDaysBetween(now, due);
  if (remainingDays <= 1) {
    return {
      state: 'atencao',
      delayDays: 0,
      remainingDays,
      label: remainingDays <= 0 ? 'Vence hoje' : 'Vence no próximo dia útil',
    };
  }
  return {
    state: 'no_prazo',
    delayDays: 0,
    remainingDays,
    label: `Faltam ${plural(remainingDays, 'dia útil', 'dias úteis')}`,
  };
}

export const isLate = (info: DeadlineInfo) => info.state === 'atrasada' || info.state === 'entregue_com_atraso';

export const isOnTime = (info: DeadlineInfo) => info.state === 'entregue_no_prazo';

export { DAY_MS };
