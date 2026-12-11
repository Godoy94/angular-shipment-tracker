export type ShipmentStatus = 'postado' | 'em_transito' | 'saiu_para_entrega' | 'entregue' | 'ocorrencia';

export type ServiceType = 'expresso' | 'padrao' | 'economico';

export interface Address {
  cep: string;
  city: string;
  state: string;
}

export interface TrackingEvent {
  id: string;
  status: ShipmentStatus;
  description: string;
  location: string;
  at: string;
}

export interface Shipment {
  id: string;
  code: string;
  recipient: string;
  sender: string;
  origin: Address;
  destination: Address;
  service: ServiceType;
  weightKg: number;
  status: ShipmentStatus;
  postedAt: string;
  /** Prazo de entrega prometido (fim do dia). */
  estimatedDelivery: string;
  deliveredAt: string | null;
  events: TrackingEvent[];
}

export interface ShipmentInput {
  code?: string;
  recipient: string;
  sender: string;
  origin: Address;
  destination: Address;
  service: ServiceType;
  weightKg: number;
}

export interface StatusUpdate {
  status: ShipmentStatus;
  description?: string;
  location?: string;
}

export type DeadlineState = 'no_prazo' | 'entregue_no_prazo' | 'entregue_com_atraso' | 'atrasada' | 'atencao';

export interface DeadlineInfo {
  state: DeadlineState;
  /** Dias úteis de atraso (0 quando não há atraso). */
  delayDays: number;
  /** Dias úteis restantes até o prazo (negativo quando vencido). */
  remainingDays: number;
  label: string;
}

export const STATUS_LABELS: Record<ShipmentStatus, string> = {
  postado: 'Postado',
  em_transito: 'Em trânsito',
  saiu_para_entrega: 'Saiu para entrega',
  entregue: 'Entregue',
  ocorrencia: 'Ocorrência',
};

export const ALL_STATUSES: ShipmentStatus[] = [
  'postado',
  'em_transito',
  'saiu_para_entrega',
  'entregue',
  'ocorrencia',
];

export const SERVICE_LABELS: Record<ServiceType, string> = {
  expresso: 'Expresso',
  padrao: 'Padrão',
  economico: 'Econômico',
};

/** Prazo base em dias úteis por modalidade. */
export const SERVICE_DAYS: Record<ServiceType, number> = {
  expresso: 2,
  padrao: 5,
  economico: 8,
};

/** Transições de status permitidas. */
export const NEXT_STATUSES: Record<ShipmentStatus, ShipmentStatus[]> = {
  postado: ['em_transito', 'ocorrencia'],
  em_transito: ['saiu_para_entrega', 'ocorrencia'],
  saiu_para_entrega: ['entregue', 'ocorrencia'],
  ocorrencia: ['em_transito', 'saiu_para_entrega'],
  entregue: [],
};
