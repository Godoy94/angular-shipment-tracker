import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MOCK_BACKEND } from '../core/mock-api.interceptor';
import { MockBackend } from '../core/mock-backend';
import { provideTestApi } from '../testing/test-providers';
import { q, qa, select, text, type } from '../testing/dom';

describe('Páginas', () => {
  let harness: RouterTestingHarness;
  let fixture: ComponentFixture<unknown>;
  let backend: MockBackend;

  const settle = async () => {
    for (let i = 0; i < 3; i++) {
      await fixture.whenStable();
      await new Promise((r) => setTimeout(r, 20));
    }
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const open = async (url: string) => {
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    fixture = harness.fixture;
    await settle();
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: provideTestApi() });
    backend = TestBed.inject(MOCK_BACKEND);
  });

  describe('Dashboard', () => {
    it('mostra os indicadores e gráficos', async () => {
      await open('/');
      const content = text(fixture);
      expect(content).toContain('Total de remessas');
      expect(content).toContain('Entregues no prazo');
      expect(content).toContain('Atrasadas');
      expect(qa(fixture, '.kpi__value').map((e) => e.textContent?.trim())[0]).toBe('24');
      expect(qa(fixture, 'app-bar-chart').length).toBe(2);
      expect(q(fixture, 'app-donut-chart')).not.toBeNull();
    });

    it('restaura os dados de exemplo', async () => {
      backend.shipments = backend.shipments.slice(0, 3);
      await open('/');
      expect(qa(fixture, '.kpi__value')[0].textContent?.trim()).toBe('3');
      qa<HTMLButtonElement>(fixture, 'button').find((b) => b.textContent?.includes('Restaurar'))!.click();
      await settle();
      expect(qa(fixture, '.kpi__value')[0].textContent?.trim()).toBe('24');
    });
  });

  describe('Detalhes da remessa', () => {
    it('mostra a linha do tempo em ordem decrescente', async () => {
      const shipment = backend.shipments.find((s) => s.status === 'em_transito')!;
      await open(`/remessas/${shipment.id}`);
      expect(q(fixture, 'h1')?.textContent).toContain(shipment.code);
      const items = qa(fixture, '.timeline__item');
      expect(items.length).toBe(shipment.events.length);
      expect(items[0].textContent).toContain(shipment.events[shipment.events.length - 1].description);
    });

    it('simula a próxima atualização de status', async () => {
      const shipment = backend.shipments.find((s) => s.status === 'postado')!;
      const before = shipment.events.length;
      await open(`/remessas/${shipment.id}`);
      qa<HTMLButtonElement>(fixture, 'button').find((b) => b.textContent?.includes('Simular próxima'))!.click();
      await settle();
      expect(backend.find(shipment.id).status).toBe('em_transito');
      expect(qa(fixture, '.timeline__item').length).toBe(before + 1);
    });

    it('registra uma ocorrência manual com observação', async () => {
      const shipment = backend.shipments.find((s) => s.status === 'saiu_para_entrega')!;
      await open(`/remessas/${shipment.id}`);
      select(fixture, '#novo-status', 'ocorrencia');
      type(fixture, '#obs', 'Endereço não localizado');
      q<HTMLFormElement>(fixture, 'form.manual')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await settle();
      const updated = backend.find(shipment.id);
      expect(updated.status).toBe('ocorrencia');
      expect(updated.events[updated.events.length - 1].description).toBe('Endereço não localizado');
    });

    it('não oferece atualização para remessa entregue', async () => {
      const shipment = backend.shipments.find((s) => s.status === 'entregue')!;
      await open(`/remessas/${shipment.id}`);
      expect(text(fixture)).toContain('Remessa entregue. Não há novas atualizações');
    });

    it('exclui a remessa após confirmação', async () => {
      const shipment = backend.shipments[0];
      await open(`/remessas/${shipment.id}`);
      qa<HTMLButtonElement>(fixture, 'button').find((b) => b.textContent?.includes('Excluir remessa'))!.click();
      fixture.detectChanges();
      qa<HTMLButtonElement>(fixture, 'button').find((b) => b.textContent?.includes('Confirmar exclusão'))!.click();
      await settle();
      expect(backend.shipments.some((s) => s.id === shipment.id)).toBe(false);
      expect(TestBed.inject(Router).url).toBe('/remessas');
    });

    it('mostra erro para remessa inexistente', async () => {
      await open('/remessas/nao-existe');
      expect(text(fixture)).toContain('Remessa não encontrada');
    });
  });

  describe('Nova remessa', () => {
    it('exibe erros de validação ao enviar vazio', async () => {
      await open('/remessas/nova');
      q<HTMLFormElement>(fixture, 'form')!.dispatchEvent(new Event('submit'));
      fixture.detectChanges();
      const content = text(fixture);
      expect(content).toContain('Informe o nome do destinatário');
      expect(content).toContain('Informe o CEP.');
      expect(backend.shipments.length).toBe(24);
    });

    it('valida formato do código e do CEP', async () => {
      await open('/remessas/nova');
      type(fixture, '#codigo', 'ABC123');
      type(fixture, '#cep-destino', '123');
      q<HTMLInputElement>(fixture, '#cep-destino')!.dispatchEvent(new Event('blur'));
      q<HTMLFormElement>(fixture, 'form')!.dispatchEvent(new Event('submit'));
      fixture.detectChanges();
      expect(text(fixture)).toContain('Código inválido');
      expect(text(fixture)).toContain('CEP inválido');
    });

    it('calcula a previsão de entrega a partir dos CEPs', async () => {
      await open('/remessas/nova');
      expect(text(fixture)).toContain('Preencha os CEPs');
      type(fixture, '#cep-destino', '80010000');
      fixture.detectChanges();
      expect(text(fixture)).toContain('dias úteis');
      expect(text(fixture)).toContain('Entrega estimada até');
    });

    it('cadastra uma remessa válida e navega para os detalhes', async () => {
      await open('/remessas/nova');
      type(fixture, '#destinatario', 'Maria Silva');
      type(fixture, '#cep-destino', '80010000');
      type(fixture, '#cidade-destino', 'Curitiba');
      select(fixture, '#uf-destino', 'PR');
      q<HTMLFormElement>(fixture, 'form')!.dispatchEvent(new Event('submit'));
      await settle();
      expect(backend.shipments.length).toBe(25);
      const created = backend.shipments[0];
      expect(created.recipient).toBe('Maria Silva');
      expect(created.destination.cep).toBe('80010000');
      expect(TestBed.inject(Router).url).toBe(`/remessas/${created.id}`);
    });

    it('informa erro quando o código já existe', async () => {
      await open('/remessas/nova');
      type(fixture, '#codigo', backend.shipments[0].code);
      type(fixture, '#destinatario', 'Maria Silva');
      type(fixture, '#cep-destino', '80010000');
      type(fixture, '#cidade-destino', 'Curitiba');
      select(fixture, '#uf-destino', 'PR');
      q<HTMLFormElement>(fixture, 'form')!.dispatchEvent(new Event('submit'));
      await settle();
      expect(text(fixture)).toContain('Já existe uma remessa com este código');
      expect(backend.shipments.length).toBe(24);
    });
  });

  describe('Rastreio público', () => {
    it('lista códigos de exemplo', async () => {
      await open('/rastreio');
      expect(qa(fixture, '.chip').length).toBe(3);
    });

    it('mostra o resultado quando o código está na URL', async () => {
      const shipment = backend.shipments[2];
      await open(`/rastreio/${shipment.code}`);
      expect(q(fixture, '#resultado-titulo')?.textContent).toContain(shipment.code);
      expect(qa(fixture, '.timeline__item').length).toBe(shipment.events.length);
    });

    it('aceita o código por query param', async () => {
      const shipment = backend.shipments[4];
      await open(`/rastreio?codigo=${shipment.code.toLowerCase()}`);
      expect(q(fixture, '#resultado-titulo')?.textContent).toContain(shipment.code);
    });

    it('valida o formato do código digitado', async () => {
      await open('/rastreio');
      type(fixture, '#codigo-rastreio', '123');
      q<HTMLFormElement>(fixture, 'form.search')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await settle();
      expect(text(fixture)).toContain('Código inválido');
      expect(TestBed.inject(Router).url).toBe('/rastreio');
    });

    it('navega para o resultado ao enviar um código válido', async () => {
      await open('/rastreio');
      const code = backend.shipments[1].code;
      type(fixture, '#codigo-rastreio', code);
      q<HTMLFormElement>(fixture, 'form.search')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await settle();
      expect(TestBed.inject(Router).url).toBe(`/rastreio/${code}`);
      expect(q(fixture, '#resultado-titulo')?.textContent).toContain(code);
    });

    it('informa quando o código não é encontrado', async () => {
      await open('/rastreio/ZZ000000000ZZ');
      expect(text(fixture)).toContain('Nenhuma encomenda encontrada');
    });
  });
});
