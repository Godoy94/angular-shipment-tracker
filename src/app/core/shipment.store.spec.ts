import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { MOCK_BACKEND, mockApiInterceptor } from './mock-api.interceptor';
import { computeStats, ShipmentStore } from './shipment.store';
import { provideTestApi } from '../testing/test-providers';

describe('ShipmentStore', () => {
  let store: ShipmentStore;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: provideTestApi(false) });
    store = TestBed.inject(ShipmentStore);
  });

  it('carrega as remessas e calcula estatísticas', async () => {
    expect(store.loaded()).toBe(false);
    await store.loadAll();
    expect(store.loaded()).toBe(true);
    expect(store.loading()).toBe(false);
    expect(store.shipments().length).toBe(24);
    expect(store.stats().total).toBe(24);
    expect(store.stats().inTransit + store.stats().delivered).toBe(24);
  });

  it('cria, avança e remove remessas atualizando o estado', async () => {
    await store.loadAll();
    const created = await store.create({
      recipient: 'Maria Silva',
      sender: 'Loja Aurora',
      origin: { cep: '01310100', city: 'São Paulo', state: 'SP' },
      destination: { cep: '80010000', city: 'Curitiba', state: 'PR' },
      service: 'expresso',
      weightKg: 1,
    });
    expect(store.shipments().length).toBe(25);
    expect(store.shipments()[0].id).toBe(created.id);

    const advanced = await store.advance(created.id);
    expect(advanced.status).toBe('em_transito');
    expect(store.shipments().find((s) => s.id === created.id)?.status).toBe('em_transito');

    await store.updateStatus(created.id, { status: 'ocorrencia' });
    expect(store.shipments().find((s) => s.id === created.id)?.status).toBe('ocorrencia');

    await store.remove(created.id);
    expect(store.shipments().length).toBe(24);
  });

  it('expõe erro quando a API falha', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([mockApiInterceptor])),
        { provide: MOCK_BACKEND, useValue: { handle: () => { throw new Error('falhou'); } } },
      ],
    });
    const s = TestBed.inject(ShipmentStore);
    await s.loadAll();
    expect(s.error()).toBe('falhou');
    expect(s.loading()).toBe(false);
  });
});

describe('computeStats', () => {
  it('retorna zeros para lista vazia', () => {
    const stats = computeStats([]);
    expect(stats.total).toBe(0);
    expect(stats.onTimeRate).toBe(0);
  });
});
