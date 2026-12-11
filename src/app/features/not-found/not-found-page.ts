import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card empty">
      <h1>404</h1>
      <p class="muted">A página que você procura não existe.</p>
      <a routerLink="/" class="btn btn--primary">Voltar ao dashboard</a>
    </section>
  `,
  styles: `.empty { text-align: center; padding: 3rem 1rem; h1 { font-size: 3rem; margin: 0; } }`,
})
export class NotFoundPage {}
