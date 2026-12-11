import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { STATUS_LABELS, ShipmentStatus } from '../core/models';

@Component({
  selector: 'app-status-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="badge" [class]="'badge badge--' + status()"><span class="dot" aria-hidden="true"></span>{{ label() }}</span>`,
  styles: `
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      padding: 0.2rem 0.6rem;
      border-radius: 999px;
      font-size: 0.78rem;
      font-weight: 600;
      white-space: nowrap;
      background: var(--badge-bg);
      color: var(--badge-fg);
    }
    .dot {
      width: 0.5rem;
      height: 0.5rem;
      border-radius: 50%;
      background: currentColor;
    }
    .badge--postado { --badge-bg: var(--st-postado-bg); --badge-fg: var(--st-postado-fg); }
    .badge--em_transito { --badge-bg: var(--st-transito-bg); --badge-fg: var(--st-transito-fg); }
    .badge--saiu_para_entrega { --badge-bg: var(--st-saiu-bg); --badge-fg: var(--st-saiu-fg); }
    .badge--entregue { --badge-bg: var(--st-entregue-bg); --badge-fg: var(--st-entregue-fg); }
    .badge--ocorrencia { --badge-bg: var(--st-ocorrencia-bg); --badge-fg: var(--st-ocorrencia-fg); }
  `,
})
export class StatusBadge {
  readonly status = input.required<ShipmentStatus>();
  readonly label = computed(() => STATUS_LABELS[this.status()]);
}
