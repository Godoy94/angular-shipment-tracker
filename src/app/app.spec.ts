import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { App } from './app';
import { provideTestApi } from './testing/test-providers';

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideTestApi()],
    }).compileComponents();
  });

  it('cria o componente raiz', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('renderiza o layout com o menu principal', async () => {
    const harness = await RouterTestingHarness.create('/');
    const el = harness.routeNativeElement as HTMLElement;
    expect(el.querySelector('.brand')?.textContent).toContain('RotaLog');
    expect(el.querySelectorAll('nav a').length).toBe(4);
  });

  it('mostra a página 404 para rotas desconhecidas', async () => {
    const harness = await RouterTestingHarness.create('/nao-existe');
    expect((harness.routeNativeElement as HTMLElement).textContent).toContain('404');
  });
});
