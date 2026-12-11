import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideTestApi } from '../../testing/test-providers';
import { qa } from '../../testing/dom';

describe('ShipmentsPage', () => {
  let harness: RouterTestingHarness;
  let fixture: ComponentFixture<unknown>;

  const settle = async () => {
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 20));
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
  });

  const rows = () => qa(fixture, 'tbody tr');

  it('lista as remessas paginadas', async () => {
    await open('/remessas');
    expect(rows().length).toBe(8);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('24 de 24 remessas');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Página 1 de 3');
  });

  it('aplica o filtro de status vindo da URL', async () => {
    await open('/remessas?status=ocorrencia');
    expect(rows().length).toBe(3);
    expect(rows().every((r) => r.textContent?.includes('Ocorrência'))).toBe(true);
  });

  it('filtra por prazo atrasado via URL', async () => {
    await open('/remessas?prazo=atrasadas');
    expect(rows().length).toBeGreaterThan(0);
    expect(rows().every((r) => /atras/i.test(r.textContent ?? ''))).toBe(true);
  });

  it('busca por código via URL', async () => {
    await open('/remessas');
    const code = rows()[0].querySelector('a.code')!.textContent!.trim();
    await harness.navigateByUrl(`/remessas?q=${code}`);
    await settle();
    expect(rows().length).toBe(1);
    expect(rows()[0].textContent).toContain(code);
  });

  it('grava o status selecionado na URL', async () => {
    await open('/remessas');
    const select = (fixture.nativeElement as HTMLElement).querySelector<HTMLSelectElement>('#status')!;
    select.value = 'entregue';
    select.dispatchEvent(new Event('change'));
    await settle();
    expect(TestBed.inject(Router).url).toContain('status=entregue');
    expect(rows().every((r) => r.textContent?.includes('Entregue'))).toBe(true);
  });

  it('navega entre páginas pela URL', async () => {
    await open('/remessas?pagina=3');
    expect(rows().length).toBe(8);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Página 3 de 3');
  });

  it('mostra estado vazio e limpa filtros', async () => {
    await open('/remessas?q=zzzzzz');
    expect(rows().length).toBe(0);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Nenhuma remessa encontrada');
    qa<HTMLButtonElement>(fixture, 'button').find((b) => b.textContent?.includes('Limpar filtros'))!.click()
    await settle();
    expect(rows().length).toBe(8);
  });
});
