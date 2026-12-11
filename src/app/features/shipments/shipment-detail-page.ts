import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, apiErrorMessage } from '../../core/api.service';
import { deadlineInfo } from '../../core/deadline';
import { NEXT_STATUSES, SERVICE_LABELS, STATUS_LABELS, Shipment, ShipmentStatus } from '../../core/models';
import { ShipmentStore } from '../../core/shipment.store';
import { ToastService } from '../../core/toast.service';
import { DeadlineBadge } from '../../shared/deadline-badge';
import { Loading } from '../../shared/loading';
import { StatusBadge } from '../../shared/status-badge';
import { Timeline } from '../../shared/timeline';
import { formatCep } from '../../core/validators';

const FLOW: ShipmentStatus[] = ['postado', 'em_transito', 'saiu_para_entrega', 'entregue'];

@Component({
  selector: 'app-shipment-detail-page',
  imports: [RouterLink, ReactiveFormsModule, DatePipe, DecimalPipe, DeadlineBadge, Loading, StatusBadge, Timeline],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav aria-label="Navegação estrutural" class="breadcrumb">
      <a routerLink="/remessas">← Voltar para remessas</a>
    </nav>

    @if (loading()) {
      <app-loading label="Carregando remessa..." />
    } @else if (error()) {
      <div class="card empty" role="alert">
        <h1>Remessa não encontrada</h1>
        <p class="muted">{{ error() }}</p>
        <a routerLink="/remessas" class="btn btn--primary">Ver remessas</a>
      </div>
    } @else if (shipment(); as s) {
      <header class="detail-head">
        <div>
          <p class="muted small">Código de rastreio</p>
          <h1 class="code">{{ s.code }}</h1>
          <div class="detail-head__badges">
            <app-status-badge [status]="s.status" />
            <app-deadline-badge [shipment]="s" />
          </div>
        </div>
        <div class="detail-head__actions">
          <button type="button" class="btn btn--ghost" (click)="copyCode(s.code)">Copiar código</button>
          <a routerLink="/rastreio" [queryParams]="{ codigo: s.code }" class="btn btn--ghost">Ver como cliente</a>
        </div>
      </header>

      <ol class="steps" aria-label="Progresso da entrega">
        @for (step of flow; track step; let i = $index) {
          <li [class.done]="i < progressIndex()" [class.current]="i === progressIndex()" [attr.aria-current]="i === progressIndex() ? 'step' : null">
            <span class="steps__dot" aria-hidden="true">{{ i < progressIndex() ? '✓' : i + 1 }}</span>
            <span>{{ statusLabels[step] }}</span>
          </li>
        }
      </ol>
      @if (s.status === 'ocorrencia') {
        <div class="alert alert--warn" role="status">Há uma ocorrência nesta remessa. Verifique a linha do tempo.</div>
      }

      <div class="detail-grid">
        <section class="card" aria-labelledby="titulo-timeline">
          <h2 id="titulo-timeline">Linha do tempo</h2>
          <app-timeline [events]="s.events" />
        </section>

        <div class="side">
          <section class="card" aria-labelledby="titulo-info">
            <h2 id="titulo-info">Informações</h2>
            <dl class="info">
              <dt>Destinatário</dt><dd>{{ s.recipient }}</dd>
              <dt>Remetente</dt><dd>{{ s.sender }}</dd>
              <dt>Origem</dt><dd>{{ s.origin.city }}/{{ s.origin.state }} · CEP {{ formatCep(s.origin.cep) }}</dd>
              <dt>Destino</dt><dd>{{ s.destination.city }}/{{ s.destination.state }} · CEP {{ formatCep(s.destination.cep) }}</dd>
              <dt>Modalidade</dt><dd>{{ serviceLabels[s.service] }}</dd>
              <dt>Peso</dt><dd>{{ s.weightKg | number: '1.1-1' }} kg</dd>
              <dt>Postado em</dt><dd>{{ s.postedAt | date: "dd/MM/yyyy 'às' HH:mm" }}</dd>
              <dt>Previsão de entrega</dt><dd>{{ s.estimatedDelivery | date: 'dd/MM/yyyy' }}</dd>
              @if (s.deliveredAt) {
                <dt>Entregue em</dt><dd>{{ s.deliveredAt | date: "dd/MM/yyyy 'às' HH:mm" }}</dd>
              }
              <dt>Situação do prazo</dt><dd>{{ deadline().label }}</dd>
            </dl>
          </section>

          <section class="card" aria-labelledby="titulo-atualizar">
            <h2 id="titulo-atualizar">Atualizar status</h2>
            @if (nextStatuses().length === 0) {
              <p class="muted">Remessa entregue. Não há novas atualizações possíveis.</p>
            } @else {
              <p class="muted small">Simule o retorno da transportadora ou registre uma atualização manual.</p>
              <button type="button" class="btn btn--primary btn--block" (click)="advance()" [disabled]="busy()">
                {{ busy() ? 'Atualizando...' : 'Simular próxima atualização' }}
              </button>
              <form class="manual" [formGroup]="manualForm" (ngSubmit)="applyManual()">
                <div class="field">
                  <label for="novo-status">Novo status</label>
                  <select id="novo-status" formControlName="status">
                    @for (st of nextStatuses(); track st) {
                      <option [value]="st">{{ statusLabels[st] }}</option>
                    }
                  </select>
                </div>
                <div class="field">
                  <label for="obs">Observação (opcional)</label>
                  <input id="obs" type="text" formControlName="note" maxlength="120" placeholder="Ex.: endereço não localizado" />
                </div>
                <button type="submit" class="btn btn--ghost btn--block" [disabled]="busy()">Registrar atualização</button>
              </form>
            }
            @if (updateError()) {
              <p class="error" role="alert">{{ updateError() }}</p>
            }
          </section>

          <section class="card danger-zone">
            @if (!confirmDelete()) {
              <button type="button" class="btn btn--danger-ghost" (click)="confirmDelete.set(true)">Excluir remessa</button>
            } @else {
              <p>Excluir a remessa <strong>{{ s.code }}</strong>?</p>
              <div class="row">
                <button type="button" class="btn btn--danger" (click)="remove()" [disabled]="busy()">Confirmar exclusão</button>
                <button type="button" class="btn btn--ghost" (click)="confirmDelete.set(false)">Cancelar</button>
              </div>
            }
          </section>
        </div>
      </div>
    }
  `,
  styles: `
    h1 { margin: 0; }
    h2 { font-size: 1.05rem; margin: 0 0 1rem; }
    .breadcrumb { margin-bottom: 1rem; font-size: 0.9rem; }
    .small { font-size: 0.8rem; margin: 0; }
    .code { font-family: var(--mono); letter-spacing: 0.02em; }
    .detail-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 1rem; align-items: flex-end; margin-bottom: 1.25rem; }
    .detail-head__badges, .detail-head__actions, .row { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
    .detail-head__badges { margin-top: 0.5rem; }
    .steps {
      list-style: none; display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.5rem; padding: 0; margin: 0 0 1.25rem;
      li { display: flex; align-items: center; gap: 0.5rem; font-size: 0.85rem; color: var(--muted); padding-top: 0.6rem; border-top: 3px solid var(--border); }
      li.done, li.current { color: var(--text); border-top-color: var(--primary); font-weight: 600; }
      li.done { border-top-color: var(--success); }
    }
    .steps__dot {
      display: grid; place-items: center; width: 1.5rem; height: 1.5rem; border-radius: 50%; font-size: 0.75rem;
      background: var(--surface-2); border: 1px solid var(--border); flex: none;
    }
    .done .steps__dot { background: var(--success); color: #fff; border-color: var(--success); }
    .current .steps__dot { background: var(--primary); color: #fff; border-color: var(--primary); }
    .detail-grid { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); gap: 1.25rem; align-items: start; }
    .side { display: grid; gap: 1.25rem; }
    .info { display: grid; grid-template-columns: auto 1fr; gap: 0.45rem 1rem; margin: 0; font-size: 0.9rem; }
    .info dt { color: var(--muted); }
    .info dd { margin: 0; font-weight: 500; text-align: right; }
    .manual { display: grid; gap: 0.75rem; margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--border); }
    .danger-zone { display: grid; gap: 0.5rem; p { margin: 0; } }
    .empty { text-align: center; padding: 2.5rem 1rem; }
    @media (max-width: 860px) { .detail-grid { grid-template-columns: 1fr; } }
    @media (max-width: 560px) { .steps { grid-template-columns: repeat(2, 1fr); } }
  `,
})
export class ShipmentDetailPage {
  readonly id = input.required<string>();

  private readonly api = inject(ApiService);
  private readonly store = inject(ShipmentStore);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly shipment = signal<Shipment | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly busy = signal(false);
  readonly updateError = signal<string | null>(null);
  readonly confirmDelete = signal(false);

  readonly flow = FLOW;
  readonly statusLabels = STATUS_LABELS;
  readonly serviceLabels = SERVICE_LABELS;
  readonly formatCep = formatCep;

  readonly manualStatus = new FormControl<ShipmentStatus>('em_transito', { nonNullable: true });
  readonly note = new FormControl('', { nonNullable: true });
  readonly manualForm = new FormGroup({ status: this.manualStatus, note: this.note });

  readonly nextStatuses = computed(() => {
    const s = this.shipment();
    return s ? NEXT_STATUSES[s.status] : [];
  });
  readonly deadline = computed(() => deadlineInfo(this.shipment()!));
  readonly progressIndex = computed(() => {
    const s = this.shipment();
    if (!s) return 0;
    if (s.status === 'ocorrencia') {
      const before = [...s.events].reverse().find((e) => e.status !== 'ocorrencia');
      return Math.max(0, FLOW.indexOf(before?.status ?? 'em_transito'));
    }
    return FLOW.indexOf(s.status);
  });

  constructor() {
    effect(() => {
      void this.load(this.id());
    });
    effect(() => {
      const next = this.nextStatuses();
      if (next.length && !next.includes(this.manualStatus.value)) this.manualStatus.setValue(next[0]);
    });
  }

  private async load(id: string) {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.shipment.set(await firstValueFrom(this.api.get(id)));
    } catch (e) {
      this.shipment.set(null);
      this.error.set(apiErrorMessage(e, 'Remessa não encontrada.'));
    } finally {
      this.loading.set(false);
    }
  }

  async advance() {
    await this.run(() => this.store.advance(this.id()), 'Status atualizado.');
  }

  async applyManual() {
    const description = this.note.value.trim() || undefined;
    await this.run(
      () => this.store.updateStatus(this.id(), { status: this.manualStatus.value, description }),
      'Atualização registrada.',
    );
    this.note.setValue('');
  }

  private async run(action: () => Promise<Shipment>, success: string) {
    this.busy.set(true);
    this.updateError.set(null);
    try {
      this.shipment.set(await action());
      this.toast.show(success);
    } catch (e) {
      this.updateError.set(apiErrorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }

  async remove() {
    this.busy.set(true);
    try {
      await this.store.remove(this.id());
      this.toast.show('Remessa excluída.', 'info');
      await this.router.navigate(['/remessas']);
    } catch (e) {
      this.updateError.set(apiErrorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }

  async copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      this.toast.show('Código copiado.', 'info');
    } catch {
      this.toast.show(`Código: ${code}`, 'info');
    }
  }
}
