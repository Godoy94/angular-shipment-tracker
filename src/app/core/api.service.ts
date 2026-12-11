import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Shipment, ShipmentInput, ShipmentStatus, StatusUpdate } from './models';
import { normalizeCode } from './validators';

export interface ListParams {
  q?: string;
  status?: string;
  service?: string;
}

export function apiErrorMessage(error: unknown, fallback = 'Não foi possível concluir a operação.'): string {
  if (error instanceof HttpErrorResponse) {
    const message = (error.error as { message?: string } | null)?.message;
    if (message) return message;
  }
  return fallback;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  list(params: ListParams = {}): Observable<Shipment[]> {
    let httpParams = new HttpParams();
    for (const [key, value] of Object.entries(params)) {
      if (value) httpParams = httpParams.set(key, value);
    }
    return this.http.get<Shipment[]>('/api/shipments', { params: httpParams });
  }

  get(id: string): Observable<Shipment> {
    return this.http.get<Shipment>(`/api/shipments/${encodeURIComponent(id)}`);
  }

  create(input: ShipmentInput): Observable<Shipment> {
    return this.http.post<Shipment>('/api/shipments', input);
  }

  advance(id: string): Observable<Shipment> {
    return this.http.post<Shipment>(`/api/shipments/${encodeURIComponent(id)}/advance`, {});
  }

  updateStatus(id: string, update: StatusUpdate | { status: ShipmentStatus }): Observable<Shipment> {
    return this.http.post<Shipment>(`/api/shipments/${encodeURIComponent(id)}/status`, update);
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`/api/shipments/${encodeURIComponent(id)}`);
  }

  track(code: string): Observable<Shipment> {
    return this.http.get<Shipment>(`/api/track/${encodeURIComponent(normalizeCode(code))}`);
  }

  reset(): Observable<Shipment[]> {
    return this.http.post<Shipment[]>('/api/reset', {});
  }
}

