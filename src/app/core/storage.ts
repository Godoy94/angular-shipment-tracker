import { InjectionToken } from '@angular/core';
import { Shipment } from './models';

export const STORAGE_KEY = 'angular-shipment-tracker:shipments:v1';

export interface ShipmentStorage {
  load(): Shipment[] | null;
  save(shipments: Shipment[]): void;
  clear(): void;
}

/** Persistência em localStorage, tolerante a ambientes sem storage (ou com storage bloqueado). */
export class LocalShipmentStorage implements ShipmentStorage {
  constructor(private readonly key = STORAGE_KEY) {}

  private get storage(): Storage | null {
    try {
      return typeof localStorage === 'undefined' ? null : localStorage;
    } catch {
      return null;
    }
  }

  load(): Shipment[] | null {
    try {
      const raw = this.storage?.getItem(this.key);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed) ? (parsed as Shipment[]) : null;
    } catch {
      return null;
    }
  }

  save(shipments: Shipment[]): void {
    try {
      this.storage?.setItem(this.key, JSON.stringify(shipments));
    } catch {
      // storage cheio ou indisponível: segue apenas em memória
    }
  }

  clear(): void {
    try {
      this.storage?.removeItem(this.key);
    } catch {
      // ignora
    }
  }
}

export class MemoryShipmentStorage implements ShipmentStorage {
  private data: Shipment[] | null = null;
  load() {
    return this.data ? structuredClone(this.data) : null;
  }
  save(shipments: Shipment[]) {
    this.data = structuredClone(shipments);
  }
  clear() {
    this.data = null;
  }
}

export const SHIPMENT_STORAGE = new InjectionToken<ShipmentStorage>('SHIPMENT_STORAGE', {
  providedIn: 'root',
  factory: () => new LocalShipmentStorage(),
});
