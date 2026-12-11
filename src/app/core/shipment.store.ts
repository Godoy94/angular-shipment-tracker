import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService, ListParams, apiErrorMessage } from './api.service';
import { deadlineInfo, isLate } from './deadline';
import { ALL_STATUSES, Shipment, ShipmentInput, ShipmentStatus, StatusUpdate } from './models';

export interface DashboardStats {
  total: number;
  inTransit: number;
  delivered: number;
  deliveredOnTime: number;
  late: number;
  occurrences: number;
  onTimeRate: number;
  byStatus: Record<ShipmentStatus, number>;
}

export function computeStats(shipments: Shipment[], now = new Date()): DashboardStats {
  const byStatus = Object.fromEntries(ALL_STATUSES.map((s) => [s, 0])) as Record<ShipmentStatus, number>;
  let deliveredOnTime = 0;
  let late = 0;
  for (const s of shipments) {
    byStatus[s.status]++;
    const info = deadlineInfo(s, now);
    if (info.state === 'entregue_no_prazo') deliveredOnTime++;
    if (isLate(info)) late++;
  }
  const delivered = byStatus.entregue;
  return {
    total: shipments.length,
    inTransit: byStatus.postado + byStatus.em_transito + byStatus.saiu_para_entrega + byStatus.ocorrencia,
    delivered,
    deliveredOnTime,
    late,
    occurrences: byStatus.ocorrencia,
    onTimeRate: delivered === 0 ? 0 : Math.round((deliveredOnTime / delivered) * 100),
    byStatus,
  };
}

/** Estado global das remessas baseado em Signals. */
@Injectable({ providedIn: 'root' })
export class ShipmentStore {
  private readonly api = inject(ApiService);

  readonly shipments = signal<Shipment[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly loaded = signal(false);

  readonly stats = computed(() => computeStats(this.shipments()));

  async load(params: ListParams = {}): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.shipments.set(await firstValueFrom(this.api.list(params)));
      this.loaded.set(true);
    } catch (e) {
      this.error.set(apiErrorMessage(e, 'Não foi possível carregar as remessas.'));
    } finally {
      this.loading.set(false);
    }
  }

  async loadAll(): Promise<void> {
    return this.load();
  }

  private upsert(updated: Shipment) {
    this.shipments.update((list) => {
      const exists = list.some((s) => s.id === updated.id);
      return exists ? list.map((s) => (s.id === updated.id ? updated : s)) : [updated, ...list];
    });
  }

  async create(input: ShipmentInput): Promise<Shipment> {
    const created = await firstValueFrom(this.api.create(input));
    this.shipments.update((list) => [created, ...list.filter((s) => s.id !== created.id)]);
    return created;
  }

  async advance(id: string): Promise<Shipment> {
    const updated = await firstValueFrom(this.api.advance(id));
    this.upsert(updated);
    return updated;
  }

  async updateStatus(id: string, update: StatusUpdate): Promise<Shipment> {
    const updated = await firstValueFrom(this.api.updateStatus(id, update));
    this.upsert(updated);
    return updated;
  }

  async remove(id: string): Promise<void> {
    await firstValueFrom(this.api.remove(id));
    this.shipments.update((list) => list.filter((s) => s.id !== id));
  }

  async reset(): Promise<void> {
    this.shipments.set(await firstValueFrom(this.api.reset()));
  }
}
