import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { deadlineInfo } from '../core/deadline';
import { Shipment } from '../core/models';

@Component({
  selector: 'app-deadline-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="dl" [class]="'dl dl--' + info().state" [title]="info().label">
    @if (info().state === 'atrasada' || info().state === 'entregue_com_atraso') {
      <span aria-hidden="true">⚠</span>
    } @else if (info().state === 'entregue_no_prazo') {
      <span aria-hidden="true">✓</span>
    }
    {{ info().label }}
  </span>`,
  styles: `
    .dl {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      font-size: 0.8rem;
      font-weight: 600;
      white-space: nowrap;
    }
    .dl--no_prazo { color: var(--muted); font-weight: 500; }
    .dl--atencao { color: var(--warn); }
    .dl--atrasada, .dl--entregue_com_atraso { color: var(--danger); }
    .dl--entregue_no_prazo { color: var(--success); }
  `,
})
export class DeadlineBadge {
  readonly shipment = input.required<Shipment>();
  readonly now = input<Date>(new Date());
  readonly info = computed(() => deadlineInfo(this.shipment(), this.now()));
}
