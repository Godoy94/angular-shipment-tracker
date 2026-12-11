import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { deadlineInfo, isLate } from '../../core/deadline';
import { ALL_STATUSES, SERVICE_LABELS, STATUS_LABELS, ServiceType } from '../../core/models';
import { ShipmentStore } from '../../core/shipment.store';
import { DeadlineBadge } from '../../shared/deadline-badge';
import { Loading } from '../../shared/loading';
import { PageHeader } from '../../shared/page-header';
import { StatusBadge } from '../../shared/status-badge';

export type DeadlineFilter = '' | 'no_prazo' | 'atrasadas';
const PAGE_SIZE = 8;

/**
 * Lista de remessas. Os filtros (`q`, `status`, `servico`, `prazo`, `pagina`) ficam na URL,
 * então a página pode ser compartilhada ou recarregada mantendo o estado.
 */
@Component({
  selector: 'app-shipments-page',
  imports: [RouterLink, ReactiveFormsModule, DatePipe, DeadlineBadge, Loading, PageHeader, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header title="Remessas" [subtitle]="filtered().length + ' de ' + store.shipments().length + ' remessas'">
      <a routerLink="/remessas/nova" class="btn btn--primary">+ Nova remessa</a>
    </app-page-header>

    <form class="card filters" role="search" aria-label="Filtros de remessas" (ngSubmit)="$event.preventDefault()">
      <div class="field filters__search">
        <label for="busca">Buscar</label>
        <input id="busca" type="search" [formControl]="search" placeholder="Código, destinatário ou cidade" autocomplete="off" />
      </div>
      <div class="field">
        <label for="status">Status</label>
        <select id="status" [value]="status()" (change)="setParam('status', $any($event.target).value)">
          <option value="">Todos</option>
          @for (s of statuses; track s) {
            <option [value]="s">{{ statusLabels[s] }}</option>
          }
        </select>
      </div>
      <div class="field">
        <label for="servico">Modalidade</label>
        <select id="servico" [value]="servico()" (change)="setParam('servico', $any($event.target).value)">
          <option value="">Todas</option>
          @for (s of services; track s) {
            <option [value]="s">{{ serviceLabels[s] }}</option>
          }
        </select>
      </div>
      <div class="field">
        <label for="prazo">Prazo</label>
        <select id="prazo" [value]="prazo()" (change)="setParam('prazo', $any($event.target).value)">
          <option value="">Todos</option>
          <option value="no_prazo">Dentro do prazo</option>
          <option value="atrasadas">Atrasadas</option>
        </select>
      </div>
      @if (hasFilters()) {
        <button type="button" class="btn btn--ghost" (click)="clearFilters()">Limpar filtros</button>
      }
    </form>

    @if (store.loading() && !store.loaded()) {
      <app-loading label="Carregando remessas..." />
    } @else if (store.error()) {
      <div class="alert alert--error" role="alert">{{ store.error() }}</div>
    } @else if (filtered().length === 0) {
      <div class="card empty" role="status">
        <p>Nenhuma remessa encontrada com os filtros atuais.</p>
        <button type="button" class="btn btn--ghost" (click)="clearFilters()">Limpar filtros</button>
      </div>
    } @else {
      <div class="card table-wrap">
        <table class="table">
          <caption class="sr-only">Lista de remessas</caption>
          <thead>
            <tr>
              <th scope="col">Código</th>
              <th scope="col">Destinatário</th>
              <th scope="col">Destino</th>
              <th scope="col">Modalidade</th>
              <th scope="col">Status</th>
              <th scope="col">Previsão</th>
              <th scope="col">Prazo</th>
              <th scope="col"><span class="sr-only">Ações</span></th>
            </tr>
          </thead>
          <tbody>
            @for (s of pageItems(); track s.id) {
              <tr>
                <td data-label="Código"><a [routerLink]="['/remessas', s.id]" class="code">{{ s.code }}</a></td>
                <td data-label="Destinatário">{{ s.recipient }}</td>
                <td data-label="Destino">{{ s.destination.city }}/{{ s.destination.state }}</td>
                <td data-label="Modalidade">{{ serviceLabels[s.service] }}</td>
                <td data-label="Status"><app-status-badge [status]="s.status" /></td>
                <td data-label="Previsão">{{ s.estimatedDelivery | date: 'dd/MM/yyyy' }}</td>
                <td data-label="Prazo"><app-deadline-badge [shipment]="s" /></td>
                <td class="actions"><a [routerLink]="['/remessas', s.id]" class="btn btn--sm btn--ghost" [attr.aria-label]="'Ver detalhes de ' + s.code">Detalhes</a></td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (totalPages() > 1) {
        <nav class="pagination" aria-label="Paginação">
          <button type="button" class="btn btn--ghost" [disabled]="currentPage() === 1" (click)="goToPage(currentPage() - 1)">Anterior</button>
          <span aria-live="polite">Página {{ currentPage() }} de {{ totalPages() }}</span>
          <button type="button" class="btn btn--ghost" [disabled]="currentPage() === totalPages()" (click)="goToPage(currentPage() + 1)">Próxima</button>
        </nav>
      }
    }
  `,
  styles: `
    .filters { display: flex; flex-wrap: wrap; gap: 0.9rem; align-items: flex-end; margin-bottom: 1.25rem; padding: 1rem 1.1rem; }
    .filters .field { flex: 1 1 9rem; }
    .filters__search { flex: 2 1 16rem !important; }
    .table-wrap { padding: 0; overflow-x: auto; }
    .table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
    .table th, .table td { padding: 0.8rem 1rem; text-align: left; border-bottom: 1px solid var(--border); vertical-align: middle; }
    .table th { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); background: var(--surface-2); }
    .table tbody tr:hover { background: var(--surface-2); }
    .table tbody tr:last-child td { border-bottom: 0; }
    .code { font-family: var(--mono); font-weight: 600; }
    .actions { text-align: right; }
    .empty { text-align: center; padding: 2.5rem 1rem; }
    .pagination { display: flex; justify-content: center; align-items: center; gap: 1rem; margin-top: 1.25rem; }

    @media (max-width: 760px) {
      .table thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
      .table, .table tbody, .table tr, .table td { display: block; width: 100%; }
      .table tr { padding: 0.6rem 0; border-bottom: 1px solid var(--border); }
      .table td { display: flex; justify-content: space-between; align-items: center; gap: 1rem; border: 0; padding: 0.3rem 1rem; }
      .table td::before { content: attr(data-label); color: var(--muted); font-size: 0.78rem; font-weight: 600; text-transform: uppercase; }
      .table td.actions { justify-content: flex-end; }
      .table td.actions::before { content: none; }
    }
  `,
})
export class ShipmentsPage {
  readonly store = inject(ShipmentStore);
  private readonly router = inject(Router);

  // Query params vinculados via withComponentInputBinding
  readonly q = input('', { transform: (v: string | undefined) => v ?? '' });
  readonly status = input('', { transform: (v: string | undefined) => v ?? '' });
  readonly servico = input('', { transform: (v: string | undefined) => v ?? '' });
  readonly prazo = input('', { transform: (v: string | undefined) => v ?? '' });
  readonly pagina = input('1', { transform: (v: string | undefined) => v ?? '1' });

  readonly statuses = ALL_STATUSES;
  readonly statusLabels = STATUS_LABELS;
  readonly services = Object.keys(SERVICE_LABELS) as ServiceType[];
  readonly serviceLabels = SERVICE_LABELS;

  readonly search = new FormControl('', { nonNullable: true });
  private readonly now = signal(new Date());

  readonly hasFilters = computed(() => !!(this.q() || this.status() || this.servico() || this.prazo()));

  readonly filtered = computed(() => {
    const q = this.q().trim().toLowerCase();
    const qCode = q.replace(/[\s-]/g, '').toUpperCase();
    const normalize = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    return this.store.shipments().filter((s) => {
      if (this.status() && s.status !== this.status()) return false;
      if (this.servico() && s.service !== this.servico()) return false;
      const late = isLate(deadlineInfo(s, this.now()));
      if (this.prazo() === 'atrasadas' && !late) return false;
      if (this.prazo() === 'no_prazo' && late) return false;
      if (!q) return true;
      return (
        s.code.includes(qCode) ||
        normalize(s.recipient).includes(normalize(q)) ||
        normalize(s.destination.city).includes(normalize(q))
      );
    });
  });

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.filtered().length / PAGE_SIZE)));
  readonly currentPage = computed(() => Math.min(Math.max(1, Number(this.pagina()) || 1), this.totalPages()));
  readonly pageItems = computed(() => {
    const start = (this.currentPage() - 1) * PAGE_SIZE;
    return this.filtered().slice(start, start + PAGE_SIZE);
  });

  constructor() {
    void this.store.loadAll();

    effect(() => {
      const q = this.q();
      if (q !== this.search.value) this.search.setValue(q, { emitEvent: false });
    });

    this.search.valueChanges
      .pipe(debounceTime(250), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((value) => this.setParam('q', value.trim()));
  }

  setParam(key: string, value: string) {
    void this.router.navigate([], {
      queryParams: { [key]: value || null, ...(key !== 'pagina' ? { pagina: null } : {}) },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  goToPage(page: number) {
    this.setParam('pagina', page > 1 ? String(page) : '');
  }

  clearFilters() {
    this.search.setValue('');
    void this.router.navigate([], { queryParams: {}, replaceUrl: true });
  }
}
