import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { EnvironmentProviders, Provider } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideLocalePtBr } from '../core/locale';
import { API_LATENCY, MOCK_BACKEND, mockApiInterceptor } from '../core/mock-api.interceptor';
import { MockBackend } from '../core/mock-backend';
import { MemoryShipmentStorage, SHIPMENT_STORAGE } from '../core/storage';
import { routes } from '../app.routes';

export const FIXED_NOW = new Date('2026-12-11T12:00:00-03:00').getTime();

/** Providers para testes: API simulada sem latência, storage em memória e rotas reais. */
export function provideTestApi(withRoutes = true): (Provider | EnvironmentProviders)[] {
  const storage = new MemoryShipmentStorage();
  return [
    provideHttpClient(withInterceptors([mockApiInterceptor])),
    provideLocalePtBr(),
    provideRouter(withRoutes ? routes : [], withComponentInputBinding()),
    { provide: API_LATENCY, useValue: { min: 0, max: 0 } },
    { provide: SHIPMENT_STORAGE, useValue: storage },
    { provide: MOCK_BACKEND, useFactory: () => new MockBackend(storage, () => FIXED_NOW) },
  ];
}
