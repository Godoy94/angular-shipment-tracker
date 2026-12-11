import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { InjectionToken, inject } from '@angular/core';
import { delay, mergeMap, of, throwError, timer } from 'rxjs';
import { ApiError, MockBackend } from './mock-backend';
import { SHIPMENT_STORAGE } from './storage';

/** Latência simulada (ms). Nos testes pode ser zerada. */
export const API_LATENCY = new InjectionToken<{ min: number; max: number }>('API_LATENCY', {
  providedIn: 'root',
  factory: () => ({ min: 300, max: 800 }),
});

export const MOCK_BACKEND = new InjectionToken<MockBackend>('MOCK_BACKEND', {
  providedIn: 'root',
  factory: () => new MockBackend(inject(SHIPMENT_STORAGE)),
});

/**
 * Intercepta chamadas a `/api/*` e responde a partir do backend simulado,
 * com latência artificial para exercitar estados de carregamento.
 */
export const mockApiInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/')) return next(req);

  const backend = inject(MOCK_BACKEND);
  const { min, max } = inject(API_LATENCY);
  const wait = max === 0 ? 0 : min + Math.random() * (max - min);
  const url = new URL(req.urlWithParams, 'http://mock.local');

  try {
    const result = backend.handle(req.method, url.pathname, url.searchParams, req.body);
    return of(new HttpResponse({ status: result.status, body: result.body, url: req.url })).pipe(delay(wait));
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 500;
    const message = error instanceof Error ? error.message : 'Erro interno';
    return timer(wait).pipe(
      mergeMap(() => throwError(() => new HttpErrorResponse({ status, error: { message }, url: req.url }))),
    );
  }
};
