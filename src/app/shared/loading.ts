import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-loading',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="loading" role="status"><span class="spinner" aria-hidden="true"></span>{{ label() }}</div>`,
  styles: `
    .loading { display: flex; align-items: center; justify-content: center; gap: 0.75rem; padding: 2.5rem 1rem; color: var(--muted); }
    .spinner {
      width: 1.25rem; height: 1.25rem; border-radius: 50%;
      border: 3px solid var(--track); border-top-color: var(--primary);
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .spinner { animation-duration: 2s; } }
  `,
})
export class Loading {
  readonly label = input('Carregando...');
}
