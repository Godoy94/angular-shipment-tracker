import { LocalShipmentStorage, MemoryShipmentStorage } from './storage';
import { buildSeed } from './seed';

describe('storage', () => {
  it('salva, carrega e limpa no localStorage', () => {
    const storage = new LocalShipmentStorage('teste:shipments');
    const seed = buildSeed(Date.now()).slice(0, 2);
    expect(storage.load()).toBeNull();
    storage.save(seed);
    expect(storage.load()).toEqual(seed);
    storage.clear();
    expect(storage.load()).toBeNull();
  });

  it('ignora conteúdo inválido no localStorage', () => {
    localStorage.setItem('teste:invalido', '{quebrado');
    expect(new LocalShipmentStorage('teste:invalido').load()).toBeNull();
    localStorage.setItem('teste:objeto', '{"a":1}');
    expect(new LocalShipmentStorage('teste:objeto').load()).toBeNull();
  });

  it('storage em memória devolve cópias', () => {
    const storage = new MemoryShipmentStorage();
    const seed = buildSeed(Date.now()).slice(0, 1);
    storage.save(seed);
    const loaded = storage.load()!;
    loaded[0].recipient = 'Alterado';
    expect(storage.load()![0].recipient).toBe(seed[0].recipient);
  });
});
