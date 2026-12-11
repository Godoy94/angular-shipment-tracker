import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { STATUS_LABELS, TrackingEvent } from '../core/models';
import { StatusBadge } from './status-badge';

@Component({
  selector: 'app-timeline',
  imports: [DatePipe, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="timeline" aria-label="Linha do tempo de eventos">
      @for (event of ordered(); track event.id; let first = $first) {
        <li class="timeline__item" [class.timeline__item--current]="first" [attr.data-status]="event.status">
          <span class="timeline__marker" aria-hidden="true"></span>
          <div class="timeline__content">
            <div class="timeline__head">
              <strong>{{ event.description }}</strong>
              @if (first) {
                <span class="timeline__current">Mais recente</span>
              }
            </div>
            <p class="timeline__meta">
              <app-status-badge [status]="event.status" />
              <span>{{ event.location }}</span>
            </p>
            <time [attr.datetime]="event.at">{{ event.at | date: "dd/MM/yyyy 'às' HH:mm" }}</time>
            <span class="sr-only">Status: {{ labels[event.status] }}</span>
          </div>
        </li>
      } @empty {
        <li class="muted">Nenhum evento registrado.</li>
      }
    </ol>
  `,
  styles: `
    .timeline { list-style: none; margin: 0; padding: 0; }
    .timeline__item {
      position: relative;
      padding: 0 0 1.25rem 1.75rem;
      border-left: 2px solid var(--border);
      margin-left: 0.5rem;
    }
    .timeline__item:last-child { border-left-color: transparent; padding-bottom: 0; }
    .timeline__marker {
      position: absolute;
      left: -0.5rem;
      top: 0.15rem;
      width: 0.9rem;
      height: 0.9rem;
      border-radius: 50%;
      background: var(--surface);
      border: 3px solid var(--muted);
    }
    .timeline__item--current .timeline__marker {
      border-color: var(--primary);
      box-shadow: 0 0 0 4px var(--primary-soft);
    }
    .timeline__item[data-status='entregue'] .timeline__marker { border-color: var(--success); }
    .timeline__item[data-status='ocorrencia'] .timeline__marker { border-color: var(--danger); }
    .timeline__head { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
    .timeline__current {
      font-size: 0.7rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--primary);
      background: var(--primary-soft);
      padding: 0.1rem 0.45rem;
      border-radius: 999px;
    }
    .timeline__meta { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin: 0.35rem 0; color: var(--muted); font-size: 0.875rem; }
    time { font-size: 0.8rem; color: var(--muted); }
  `,
})
export class Timeline {
  readonly events = input.required<TrackingEvent[]>();
  readonly labels = STATUS_LABELS;
  readonly ordered = computed(() => [...this.events()].reverse());
}
