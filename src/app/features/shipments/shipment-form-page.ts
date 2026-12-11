import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../core/api.service';
import { estimateDeliveryDate, estimateDeliveryDays } from '../../core/deadline';
import { SERVICE_DAYS, SERVICE_LABELS, ServiceType, ShipmentInput } from '../../core/models';
import { ShipmentStore } from '../../core/shipment.store';
import { ToastService } from '../../core/toast.service';
import { PageHeader } from '../../shared/page-header';
import {
  UF_LIST,
  cepValidator,
  formatCep,
  isValidCep,
  normalizeCode,
  onlyDigits,
  trackingCodeValidator,
  ufValidator,
  weightValidator,
} from '../../core/validators';

@Component({
  selector: 'app-shipment-form-page',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, PageHeader],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header title="Nova remessa" subtitle="Cadastre uma encomenda e gere o código de rastreio" />

    <div class="form-grid">
      <form class="card" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <fieldset>
          <legend>Identificação</legend>
          <div class="row">
            <div class="field">
              <label for="codigo">Código de rastreio <span class="muted">(opcional)</span></label>
              <input
                id="codigo"
                type="text"
                formControlName="code"
                placeholder="Gerado automaticamente"
                maxlength="15"
                autocomplete="off"
                [attr.aria-invalid]="invalid('code')"
                aria-describedby="codigo-ajuda codigo-erro"
              />
              <small id="codigo-ajuda" class="hint">Formato: 2 letras + 9 números + 2 letras (ex.: NX123456789BR)</small>
              @if (invalid('code')) {
                <small id="codigo-erro" class="error">Código inválido. Use o formato NX123456789BR.</small>
              }
            </div>
            <div class="field">
              <label for="remetente">Remetente</label>
              <input id="remetente" type="text" formControlName="sender" [attr.aria-invalid]="invalid('sender')" />
              @if (invalid('sender')) {
                <small class="error">Informe o remetente.</small>
              }
            </div>
          </div>
          <div class="field">
            <label for="destinatario">Destinatário</label>
            <input id="destinatario" type="text" formControlName="recipient" autocomplete="name" [attr.aria-invalid]="invalid('recipient')" />
            @if (invalid('recipient')) {
              <small class="error">Informe o nome do destinatário (mínimo 3 caracteres).</small>
            }
          </div>
        </fieldset>

        <fieldset formGroupName="origin">
          <legend>Origem</legend>
          <div class="row row--3">
            <div class="field">
              <label for="cep-origem">CEP</label>
              <input id="cep-origem" type="text" inputmode="numeric" formControlName="cep" placeholder="00000-000" maxlength="9"
                (blur)="maskCep('origin')" [attr.aria-invalid]="invalid('origin.cep')" />
              @if (invalid('origin.cep')) {
                <small class="error">{{ cepError('origin.cep') }}</small>
              }
            </div>
            <div class="field">
              <label for="cidade-origem">Cidade</label>
              <input id="cidade-origem" type="text" formControlName="city" [attr.aria-invalid]="invalid('origin.city')" />
              @if (invalid('origin.city')) { <small class="error">Informe a cidade.</small> }
            </div>
            <div class="field">
              <label for="uf-origem">UF</label>
              <select id="uf-origem" formControlName="state">
                @for (uf of ufs; track uf) { <option [value]="uf">{{ uf }}</option> }
              </select>
            </div>
          </div>
        </fieldset>

        <fieldset formGroupName="destination">
          <legend>Destino</legend>
          <div class="row row--3">
            <div class="field">
              <label for="cep-destino">CEP</label>
              <input id="cep-destino" type="text" inputmode="numeric" formControlName="cep" placeholder="00000-000" maxlength="9"
                (blur)="maskCep('destination')" [attr.aria-invalid]="invalid('destination.cep')" />
              @if (invalid('destination.cep')) {
                <small class="error">{{ cepError('destination.cep') }}</small>
              }
            </div>
            <div class="field">
              <label for="cidade-destino">Cidade</label>
              <input id="cidade-destino" type="text" formControlName="city" [attr.aria-invalid]="invalid('destination.city')" />
              @if (invalid('destination.city')) { <small class="error">Informe a cidade.</small> }
            </div>
            <div class="field">
              <label for="uf-destino">UF</label>
              <select id="uf-destino" formControlName="state" [attr.aria-invalid]="invalid('destination.state')">
                <option value="">Selecione</option>
                @for (uf of ufs; track uf) { <option [value]="uf">{{ uf }}</option> }
              </select>
              @if (invalid('destination.state')) { <small class="error">Selecione a UF.</small> }
            </div>
          </div>
        </fieldset>

        <fieldset>
          <legend>Envio</legend>
          <div class="row">
            <div class="field">
              <label for="modalidade">Modalidade</label>
              <select id="modalidade" formControlName="service">
                @for (s of services; track s) {
                  <option [value]="s">{{ serviceLabels[s] }} (a partir de {{ serviceDays[s] }} dias úteis)</option>
                }
              </select>
            </div>
            <div class="field">
              <label for="peso">Peso (kg)</label>
              <input id="peso" type="number" step="0.1" min="0.1" max="30" formControlName="weightKg" [attr.aria-invalid]="invalid('weightKg')" />
              @if (invalid('weightKg')) {
                <small class="error">Informe um peso entre 0,1 e 30 kg.</small>
              }
            </div>
          </div>
        </fieldset>

        @if (submitError()) {
          <div class="alert alert--error" role="alert">{{ submitError() }}</div>
        }

        <div class="actions">
          <a routerLink="/remessas" class="btn btn--ghost">Cancelar</a>
          <button type="submit" class="btn btn--primary" [disabled]="saving()">{{ saving() ? 'Salvando...' : 'Cadastrar remessa' }}</button>
        </div>
      </form>

      <aside class="card preview" aria-labelledby="titulo-previsao">
        <h2 id="titulo-previsao">Previsão de entrega</h2>
        @if (preview(); as p) {
          <p class="preview__days">{{ p.days }} <span>dias úteis</span></p>
          <p>Entrega estimada até <strong>{{ p.date | date: 'dd/MM/yyyy' }}</strong></p>
        } @else {
          <p class="muted">Preencha os CEPs de origem e destino para calcular o prazo.</p>
        }
        <ul class="muted small">
          <li>O prazo considera apenas dias úteis.</li>
          <li>Regiões mais distantes recebem dias adicionais.</li>
        </ul>
      </aside>
    </div>
  `,
  styles: `
    .form-grid { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 1.25rem; align-items: start; }
    form { display: grid; gap: 1.25rem; }
    fieldset { border: 0; padding: 0; margin: 0; display: grid; gap: 0.9rem; }
    legend { font-weight: 700; padding: 0; margin-bottom: 0.5rem; }
    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 0.9rem; }
    .row--3 { grid-template-columns: 1fr 1.5fr 0.7fr; }
    .hint { color: var(--muted); font-size: 0.78rem; }
    .actions { display: flex; justify-content: flex-end; gap: 0.5rem; }
    .preview h2 { margin: 0 0 0.75rem; font-size: 1.05rem; }
    .preview__days { font-size: 2.4rem; font-weight: 800; margin: 0; color: var(--primary); span { font-size: 1rem; font-weight: 600; color: var(--muted); } }
    .small { font-size: 0.8rem; padding-left: 1.1rem; }
    @media (max-width: 860px) { .form-grid { grid-template-columns: 1fr; } }
    @media (max-width: 560px) { .row, .row--3 { grid-template-columns: 1fr; } }
  `,
})
export class ShipmentFormPage {
  private readonly fb = inject(FormBuilder);
  private readonly store = inject(ShipmentStore);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly ufs = UF_LIST;
  readonly services = Object.keys(SERVICE_LABELS) as ServiceType[];
  readonly serviceLabels = SERVICE_LABELS;
  readonly serviceDays = SERVICE_DAYS;
  readonly saving = signal(false);
  readonly submitError = signal<string | null>(null);
  readonly submitted = signal(false);

  readonly form = this.fb.nonNullable.group({
    code: ['', [trackingCodeValidator]],
    sender: ['Loja Aurora', [Validators.required]],
    recipient: ['', [Validators.required, Validators.minLength(3)]],
    origin: this.fb.nonNullable.group({
      cep: ['01310-100', [Validators.required, cepValidator]],
      city: ['São Paulo', [Validators.required]],
      state: ['SP', [Validators.required, ufValidator]],
    }),
    destination: this.fb.nonNullable.group({
      cep: ['', [Validators.required, cepValidator]],
      city: ['', [Validators.required]],
      state: ['', [Validators.required, ufValidator]],
    }),
    service: ['padrao' as ServiceType, [Validators.required]],
    weightKg: [1, [Validators.required, weightValidator]],
  });

  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  readonly preview = computed(() => {
    const v = this.value();
    const originCep = v.origin?.cep ?? '';
    const destCep = v.destination?.cep ?? '';
    const service = (v.service ?? 'padrao') as ServiceType;
    if (!isValidCep(originCep) || !isValidCep(destCep)) return null;
    const now = new Date();
    return {
      days: estimateDeliveryDays(service, originCep, destCep),
      date: estimateDeliveryDate(now, service, originCep, destCep),
    };
  });

  constructor() {
    this.form.controls.code.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => {
      const normalized = normalizeCode(value);
      if (normalized !== value) this.form.controls.code.setValue(normalized, { emitEvent: false });
    });
  }

  invalid(path: string): boolean {
    const control = this.form.get(path);
    return !!control && control.invalid && (control.touched || this.submitted());
  }

  cepError(path: string): string {
    return this.form.get(path)?.hasError('required') ? 'Informe o CEP.' : 'CEP inválido. Use o formato 00000-000.';
  }

  maskCep(group: 'origin' | 'destination') {
    const control = this.form.controls[group].controls.cep;
    control.setValue(formatCep(control.value));
  }

  async submit() {
    this.submitted.set(true);
    this.submitError.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const input: ShipmentInput = {
      code: v.code ? normalizeCode(v.code) : undefined,
      sender: v.sender.trim(),
      recipient: v.recipient.trim(),
      origin: { cep: onlyDigits(v.origin.cep), city: v.origin.city.trim(), state: v.origin.state },
      destination: { cep: onlyDigits(v.destination.cep), city: v.destination.city.trim(), state: v.destination.state },
      service: v.service,
      weightKg: Number(v.weightKg),
    };
    this.saving.set(true);
    try {
      const created = await this.store.create(input);
      this.toast.show(`Remessa ${created.code} cadastrada.`);
      await this.router.navigate(['/remessas', created.id]);
    } catch (e) {
      this.submitError.set(apiErrorMessage(e));
    } finally {
      this.saving.set(false);
    }
  }
}
