import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, apiErrorMessage } from '../../core/api.service';
import { ShipmentStore } from '../../core/shipment.store';
import { SERVICE_LABELS, Shipment } from '../../core/models';
import { isValidTrackingCode, normalizeCode, trackingCodeValidator } from '../../core/validators';
import { DeadlineBadge } from '../../shared/deadline-badge';
import { Loading } from '../../shared/loading';
import { StatusBadge } from '../../shared/status-badge';
import { Timeline } from '../../shared/timeline';

/** Simulador de rastreio público: consulta uma encomenda apenas pelo código. */
@Component({
  selector: 'app-tracking-page',
  imports: [ReactiveFormsModule, DatePipe, DeadlineBadge, Loading, StatusBadge, Timeline],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="hero">
      <p class="hero__eyebrow">Rastreamento de encomendas</p>
      <h1>Onde está o seu pedido?</h1>
      <p class="hero__text">Digite o código de rastreio para acompanhar cada etapa da entrega.</p>

      <form class="search" [formGroup]="searchForm" (ngSubmit)="submit()" role="search" novalidate>
        <label for="codigo-rastreio" class="sr-only">Código de rastreio</label>
        <input
          id="codigo-rastreio"
          type="text"
          formControlName="code"
          placeholder="Ex.: NX123456789BR"
          autocomplete="off"
          maxlength="15"
          [attr.aria-invalid]="showError()"
          aria-describedby="codigo-rastreio-erro"
        />
        <button type="submit" class="btn btn--primary">Rastrear</button>
      </form>
      @if (showError()) {
        <p id="codigo-rastreio-erro" class="error" role="alert">Código inválido. Use o formato com 2 letras, 9 números e 2 letras.</p>
      }

      @if (examples().length) {
        <p class="examples">
          Experimente:
          @for (example of examples(); track example) {
            <button type="button" class="chip" (click)="useExample(example)">{{ example }}</button>
          }
        </p>
      }
    </section>

    @if (loading()) {
      <app-loading label="Consultando rastreio..." />
    } @else if (notFound()) {
      <div class="card empty" role="status">
        <h2>Nenhuma encomenda encontrada</h2>
        <p class="muted">Não encontramos o código <strong class="code">{{ searched() }}</strong>. Confira o código e tente novamente.</p>
      </div>
    } @else if (result(); as s) {
      <article class="card result" aria-labelledby="resultado-titulo">
        <header class="result__head">
          <div>
            <p class="muted small">Código de rastreio</p>
            <h2 id="resultado-titulo" class="code">{{ s.code }}</h2>
          </div>
          <div class="result__badges">
            <app-status-badge [status]="s.status" />
            <app-deadline-badge [shipment]="s" />
          </div>
        </header>
        <dl class="result__info">
          <div><dt>Destino</dt><dd>{{ s.destination.city }}/{{ s.destination.state }}</dd></div>
          <div><dt>Modalidade</dt><dd>{{ serviceLabels[s.service] }}</dd></div>
          <div><dt>Postado em</dt><dd>{{ s.postedAt | date: 'dd/MM/yyyy' }}</dd></div>
          <div>
            <dt>{{ s.deliveredAt ? 'Entregue em' : 'Previsão de entrega' }}</dt>
            <dd>{{ (s.deliveredAt ?? s.estimatedDelivery) | date: 'dd/MM/yyyy' }}</dd>
          </div>
        </dl>
        <h3>Histórico</h3>
        <app-timeline [events]="s.events" />
      </article>
    }
  `,
  styles: `
    .hero {
      text-align: center; padding: clamp(1.5rem, 5vw, 3rem) 1rem; border-radius: 1rem; margin-bottom: 1.5rem;
      background: linear-gradient(135deg, var(--primary), var(--primary-2)); color: #fff;
    }
    .hero h1 { margin: 0.25rem 0 0.5rem; font-size: clamp(1.6rem, 4vw, 2.4rem); letter-spacing: -0.02em; }
    .hero__eyebrow { margin: 0; text-transform: uppercase; letter-spacing: 0.1em; font-size: 0.75rem; opacity: 0.85; }
    .hero__text { margin: 0 0 1.25rem; opacity: 0.92; }
    .search { display: flex; gap: 0.5rem; max-width: 32rem; margin: 0 auto; }
    .search input {
      flex: 1; min-width: 0; padding: 0.8rem 1rem; border-radius: 0.6rem; border: 2px solid transparent;
      font: inherit; font-family: var(--mono); font-size: 1rem; background: #fff; color: #0f172a;
    }
    .search .btn { background: #0f172a; color: #fff; border-color: #0f172a; padding-inline: 1.25rem; }
    .hero .error { color: #fff; background: rgba(0,0,0,0.25); display: inline-block; padding: 0.25rem 0.6rem; border-radius: 0.4rem; margin: 0.75rem 0 0; }
    .examples { margin: 1rem 0 0; font-size: 0.85rem; display: flex; flex-wrap: wrap; gap: 0.4rem; justify-content: center; align-items: center; }
    .chip {
      font-family: var(--mono); font-size: 0.8rem; padding: 0.2rem 0.6rem; border-radius: 999px; cursor: pointer;
      border: 1px solid rgba(255,255,255,0.5); background: rgba(255,255,255,0.12); color: #fff;
      &:hover { background: rgba(255,255,255,0.25); }
    }
    .result { max-width: 48rem; margin: 0 auto; }
    .result__head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.75rem; align-items: center; margin-bottom: 1rem; }
    .result__head h2 { margin: 0; }
    .result__badges { display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: center; }
    .result__info { display: grid; grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr)); gap: 0.75rem; margin: 0 0 1.5rem; padding: 1rem; background: var(--surface-2); border-radius: 0.6rem; }
    .result__info dt { color: var(--muted); font-size: 0.78rem; }
    .result__info dd { margin: 0; font-weight: 600; }
    h3 { font-size: 1rem; margin: 0 0 1rem; }
    .small { font-size: 0.8rem; margin: 0; }
    .code { font-family: var(--mono); }
    .empty { text-align: center; padding: 2.5rem 1rem; max-width: 48rem; margin: 0 auto; }
    @media (max-width: 480px) { .search { flex-direction: column; } }
  `,
})
export class TrackingPage {
  /** Código vindo da rota /rastreio/:code ou do query param ?codigo= */
  readonly code = input<string | undefined>(undefined);
  readonly codigo = input<string | undefined>(undefined);

  private readonly api = inject(ApiService);
  private readonly store = inject(ShipmentStore);
  private readonly router = inject(Router);

  readonly codeCtrl = new FormControl('', { nonNullable: true, validators: [Validators.required, trackingCodeValidator] });
  readonly searchForm = new FormGroup({ code: this.codeCtrl });
  readonly result = signal<Shipment | null>(null);
  readonly loading = signal(false);
  readonly notFound = signal(false);
  readonly searched = signal('');
  readonly submitted = signal(false);
  readonly serviceLabels = SERVICE_LABELS;

  readonly examples = computed(() => this.store.shipments().slice(0, 3).map((s) => s.code));
  readonly showError = computed(() => this.submitted() && this.codeCtrl.invalid);

  constructor() {
    if (!this.store.loaded()) void this.store.loadAll();

    this.codeCtrl.valueChanges.subscribe((v) => {
      const n = normalizeCode(v);
      if (n !== v) this.codeCtrl.setValue(n, { emitEvent: false });
    });

    effect(() => {
      const fromUrl = this.code() ?? this.codigo();
      if (fromUrl) {
        this.codeCtrl.setValue(normalizeCode(fromUrl));
        void this.search(fromUrl);
      }
    });
  }

  submit() {
    this.submitted.set(true);
    const value = normalizeCode(this.codeCtrl.value);
    if (!isValidTrackingCode(value)) {
      this.codeCtrl.markAsTouched();
      return;
    }
    void this.router.navigate(['/rastreio', value]);
  }

  useExample(code: string) {
    this.submitted.set(false);
    void this.router.navigate(['/rastreio', code]);
  }

  private async search(raw: string) {
    const code = normalizeCode(raw);
    this.searched.set(code);
    this.result.set(null);
    this.notFound.set(false);
    if (!isValidTrackingCode(code)) {
      this.submitted.set(true);
      return;
    }
    this.loading.set(true);
    try {
      this.result.set(await firstValueFrom(this.api.track(code)));
    } catch (e) {
      this.notFound.set(true);
      void apiErrorMessage(e);
    } finally {
      this.loading.set(false);
    }
  }
}
