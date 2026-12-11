import { TestBed } from '@angular/core/testing';
import { buildSeed } from '../core/seed';
import { provideLocalePtBr } from '../core/locale';
import { BarChart, DonutChart } from './charts';
import { DeadlineBadge } from './deadline-badge';
import { StatusBadge } from './status-badge';
import { Timeline } from './timeline';

describe('Componentes compartilhados', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideLocalePtBr()] }));
  const seed = buildSeed(new Date('2026-12-11T12:00:00-03:00').getTime());

  it('StatusBadge traduz o status', async () => {
    const fixture = TestBed.createComponent(StatusBadge);
    fixture.componentRef.setInput('status', 'saiu_para_entrega');
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Saiu para entrega');
  });

  it('DeadlineBadge mostra a situação do prazo', async () => {
    const fixture = TestBed.createComponent(DeadlineBadge);
    const delivered = seed.find((s) => s.status === 'entregue')!;
    fixture.componentRef.setInput('shipment', delivered);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toMatch(/Entregue/);
  });

  it('Timeline lista os eventos do mais recente para o mais antigo', async () => {
    const fixture = TestBed.createComponent(Timeline);
    const shipment = seed.find((s) => s.events.length >= 3)!;
    fixture.componentRef.setInput('events', shipment.events);
    await fixture.whenStable();
    const items = (fixture.nativeElement as HTMLElement).querySelectorAll('.timeline__item');
    expect(items.length).toBe(shipment.events.length);
    expect(items[0].textContent).toContain('Mais recente');
  });

  it('Timeline mostra mensagem quando não há eventos', async () => {
    const fixture = TestBed.createComponent(Timeline);
    fixture.componentRef.setInput('events', []);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Nenhum evento registrado');
  });

  it('BarChart renderiza uma linha por item', async () => {
    const fixture = TestBed.createComponent(BarChart);
    fixture.componentRef.setInput('data', [
      { label: 'A', value: 2 },
      { label: 'B', value: 4 },
    ]);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.bars__row').length).toBe(2);
    expect((el.querySelector('.bars__fill') as HTMLElement).style.width).toBe('50%');
  });

  it('DonutChart exibe o percentual', async () => {
    const fixture = TestBed.createComponent(DonutChart);
    fixture.componentRef.setInput('value', 75);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('75%');
  });
});
