import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { deadlineInfo, isLate } from '../../core/deadline';
import { SERVICE_LABELS, STATUS_LABELS, ShipmentStatus } from '../../core/models';
import { ShipmentStore } from '../../core/shipment.store';
import { ToastService } from '../../core/toast.service';
import { BarChart, ChartDatum, DonutChart } from '../../shared/charts';
import { DeadlineBadge } from '../../shared/deadline-badge';
import { Loading } from '../../shared/loading';
import { PageHeader } from '../../shared/page-header';
import { StatusBadge } from '../../shared/status-badge';

const STATUS_COLORS: Record<ShipmentStatus, string> = {
  postado: 'var(--st-postado-fg)',
  em_transito: 'var(--st-transito-fg)',
  saiu_para_entrega: 'var(--st-saiu-fg)',
  entregue: 'var(--st-entregue-fg)',
  ocorrencia: 'var(--st-ocorrencia-fg)',
};

@Component({
  selector: 'app-dashboard-page',
  imports: [RouterLink, DatePipe, BarChart, DonutChart, DeadlineBadge, Loading, PageHeader, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header title="Dashboard" subtitle="Visão geral das entregas e prazos">
      <button type="button" class="btn btn--ghost" (click)="reset()" [disabled]="store.loading()">Restaurar dados de exemplo</button>
      <a routerLink="/remessas/nova" class="btn btn--primary">+ Nova remessa</a>
    </app-page-header>

    @if (store.loading() && !store.loaded()) {
      <app-loading label="Carregando indicadores..." />
    } @else if (store.error()) {
      <div class="alert alert--error" role="alert">
        {{ store.error() }}
        <button type="button" class="btn btn--ghost" (click)="store.loadAll()">Tentar novamente</button>
      </div>
    } @else {
      <section class="kpis" aria-label="Indicadores">
        <article class="kpi card">
          <p class="kpi__label">Total de remessas</p>
          <p class="kpi__value">{{ stats().total }}</p>
          <a routerLink="/remessas" class="kpi__link">Ver todas</a>
        </article>
        <article class="kpi card kpi--info">
          <p class="kpi__label">Em trânsito</p>
          <p class="kpi__value">{{ stats().inTransit }}</p>
          <a routerLink="/remessas" [queryParams]="{ status: 'em_transito' }" class="kpi__link">Ver em trânsito</a>
        </article>
        <article class="kpi card kpi--success">
          <p class="kpi__label">Entregues no prazo</p>
          <p class="kpi__value">{{ stats().deliveredOnTime }}</p>
          <span class="kpi__hint">de {{ stats().delivered }} entregues</span>
        </article>
        <article class="kpi card kpi--danger">
          <p class="kpi__label">Atrasadas</p>
          <p class="kpi__value">{{ stats().late }}</p>
          <a routerLink="/remessas" [queryParams]="{ prazo: 'atrasadas' }" class="kpi__link">Ver atrasadas</a>
        </article>
        <article class="kpi card kpi--warn">
          <p class="kpi__label">Ocorrências</p>
          <p class="kpi__value">{{ stats().occurrences }}</p>
          <a routerLink="/remessas" [queryParams]="{ status: 'ocorrencia' }" class="kpi__link">Ver ocorrências</a>
        </article>
      </section>

      <div class="grid-2">
        <section class="card" aria-labelledby="titulo-status">
          <h2 id="titulo-status">Remessas por status</h2>
          <app-bar-chart [data]="statusChart()" title="Quantidade de remessas por status" />
        </section>
        <section class="card donut-card" aria-labelledby="titulo-prazo">
          <h2 id="titulo-prazo">Pontualidade das entregas</h2>
          <app-donut-chart [value]="stats().onTimeRate" label="das entregas realizadas no prazo" />
          <app-bar-chart [data]="serviceChart()" title="Remessas por modalidade" />
        </section>
      </div>

      <div class="grid-2">
        <section class="card" aria-labelledby="titulo-atencao">
          <h2 id="titulo-atencao">Precisam de atenção</h2>
          @if (attention().length === 0) {
            <p class="muted">Nenhuma remessa atrasada ou com ocorrência. 🎉</p>
          } @else {
            <ul class="list">
              @for (s of attention(); track s.id) {
                <li>
                  <a [routerLink]="['/remessas', s.id]" class="code">{{ s.code }}</a>
                  <span class="list__dest">{{ s.recipient }} · {{ s.destination.city }}/{{ s.destination.state }}</span>
                  <app-status-badge [status]="s.status" />
                  <app-deadline-badge [shipment]="s" />
                </li>
              }
            </ul>
          }
        </section>
        <section class="card" aria-labelledby="titulo-recentes">
          <h2 id="titulo-recentes">Últimas atualizações</h2>
          <ul class="list">
            @for (item of recent(); track item.shipment.id + item.at) {
              <li>
                <a [routerLink]="['/remessas', item.shipment.id]" class="code">{{ item.shipment.code }}</a>
                <span class="list__dest">{{ item.description }}</span>
                <time [attr.datetime]="item.at" class="muted">{{ item.at | date: 'dd/MM HH:mm' }}</time>
              </li>
            }
          </ul>
        </section>
      </div>
    }
  `,
  styles: `
    h2 { font-size: 1.05rem; margin: 0 0 1rem; }
    .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); gap: 1rem; margin-bottom: 1.25rem; }
    .kpi { padding: 1.1rem 1.2rem; border-top: 3px solid var(--primary); }
    .kpi--info { border-top-color: var(--st-transito-fg); }
    .kpi--success { border-top-color: var(--success); }
    .kpi--danger { border-top-color: var(--danger); }
    .kpi--warn { border-top-color: var(--warn); }
    .kpi__label { margin: 0; color: var(--muted); font-size: 0.85rem; font-weight: 600; }
    .kpi__value { margin: 0.3rem 0; font-size: 2.1rem; font-weight: 800; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
    .kpi__link, .kpi__hint { font-size: 0.8rem; }
    .kpi__hint { color: var(--muted); }
    .grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr)); gap: 1.25rem; margin-bottom: 1.25rem; }
    .donut-card app-bar-chart { display: block; margin-top: 1.25rem; }
    .list { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.6rem; }
    .list li { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; padding-bottom: 0.6rem; border-bottom: 1px solid var(--border); }
    .list li:last-child { border-bottom: 0; padding-bottom: 0; }
    .list__dest { flex: 1 1 10rem; font-size: 0.875rem; }
    .code { font-family: var(--mono); font-weight: 600; }
  `,
})
export class DashboardPage {
  readonly store = inject(ShipmentStore);
  private readonly toast = inject(ToastService);
  readonly stats = this.store.stats;

  readonly statusChart = computed<ChartDatum[]>(() =>
    (Object.keys(STATUS_LABELS) as ShipmentStatus[]).map((status) => ({
      label: STATUS_LABELS[status],
      value: this.stats().byStatus[status],
      color: STATUS_COLORS[status],
    })),
  );

  readonly serviceChart = computed<ChartDatum[]>(() =>
    (Object.keys(SERVICE_LABELS) as (keyof typeof SERVICE_LABELS)[]).map((service) => ({
      label: SERVICE_LABELS[service],
      value: this.store.shipments().filter((s) => s.service === service).length,
    })),
  );

  readonly attention = computed(() =>
    this.store
      .shipments()
      .filter((s) => s.status !== 'entregue' && (isLate(deadlineInfo(s)) || s.status === 'ocorrencia'))
      .slice(0, 6),
  );

  readonly recent = computed(() =>
    this.store
      .shipments()
      .flatMap((shipment) => {
        const last = shipment.events[shipment.events.length - 1];
        return last ? [{ shipment, description: last.description, at: last.at }] : [];
      })
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, 6),
  );

  constructor() {
    void this.store.loadAll();
  }

  async reset() {
    await this.store.reset();
    this.toast.show('Dados de exemplo restaurados.', 'info');
  }
}
