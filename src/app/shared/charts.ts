import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export interface ChartDatum {
  label: string;
  value: number;
  color?: string;
}

/** Gráfico de barras horizontais em SVG/HTML puro, acessível via lista. */
@Component({
  selector: 'app-bar-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="bars" [attr.aria-label]="title()">
      @for (item of data(); track item.label) {
        <li class="bars__row">
          <span class="bars__label">{{ item.label }}</span>
          <span class="bars__track" aria-hidden="true">
            <span class="bars__fill" [style.width.%]="pct(item.value)" [style.background]="item.color ?? 'var(--primary)'"></span>
          </span>
          <span class="bars__value">{{ item.value }}</span>
        </li>
      }
    </ul>
  `,
  styles: `
    .bars { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.75rem; }
    .bars__row { display: grid; grid-template-columns: minmax(6.5rem, 9rem) 1fr 2.5rem; align-items: center; gap: 0.75rem; font-size: 0.875rem; }
    .bars__label { color: var(--muted); }
    .bars__track { height: 0.65rem; border-radius: 999px; background: var(--track); overflow: hidden; }
    .bars__fill { display: block; height: 100%; border-radius: 999px; transition: width 0.4s ease; }
    .bars__value { text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; }
    @media (max-width: 420px) {
      .bars__row { grid-template-columns: minmax(5.5rem, 7rem) 1fr 2rem; gap: 0.5rem; }
    }
  `,
})
export class BarChart {
  readonly data = input.required<ChartDatum[]>();
  readonly title = input('Gráfico de barras');
  private readonly max = computed(() => Math.max(1, ...this.data().map((d) => d.value)));
  pct(value: number) {
    return (value / this.max()) * 100;
  }
}

/** Indicador circular (donut) em SVG. */
@Component({
  selector: 'app-donut-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="donut">
      <svg viewBox="0 0 42 42" role="img" [attr.aria-label]="label() + ': ' + value() + '%'">
        <circle class="donut__bg" cx="21" cy="21" r="15.9155" />
        <circle
          class="donut__fg"
          cx="21"
          cy="21"
          r="15.9155"
          [attr.stroke]="color()"
          [attr.stroke-dasharray]="value() + ' ' + (100 - value())"
          stroke-dashoffset="25"
        />
        <text x="21" y="22.5" class="donut__text">{{ value() }}%</text>
      </svg>
      <p class="donut__label">{{ label() }}</p>
    </div>
  `,
  styles: `
    .donut { display: grid; justify-items: center; gap: 0.5rem; }
    svg { width: 9.5rem; height: 9.5rem; }
    circle { fill: none; stroke-width: 4; }
    .donut__bg { stroke: var(--track); }
    .donut__fg { transition: stroke-dasharray 0.5s ease; stroke-linecap: round; }
    .donut__text { font-size: 0.5rem; font-weight: 700; text-anchor: middle; fill: var(--text); }
    .donut__label { margin: 0; color: var(--muted); font-size: 0.875rem; text-align: center; }
  `,
})
export class DonutChart {
  readonly value = input.required<number>();
  readonly label = input('Percentual');
  readonly color = input('var(--success)');
}
