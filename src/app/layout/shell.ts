import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ThemeService } from '../core/theme.service';
import { ToastService } from '../core/toast.service';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="skip-link" href="#conteudo">Pular para o conteúdo</a>
    <header class="topbar">
      <div class="topbar__inner">
        <a routerLink="/" class="brand" aria-label="RotaLog — página inicial">
          <span class="brand__logo" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z" /><circle cx="7" cy="18" r="1.8" /><circle cx="17.5" cy="18" r="1.8" />
            </svg>
          </span>
          <span>Rota<strong>Log</strong></span>
        </a>

        <button
          type="button"
          class="menu-toggle"
          [attr.aria-expanded]="menuOpen()"
          aria-controls="menu-principal"
          (click)="menuOpen.set(!menuOpen())"
        >
          <span aria-hidden="true">☰</span> Menu
        </button>

        <nav id="menu-principal" class="nav" [class.nav--open]="menuOpen()" aria-label="Menu principal">
          <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" (click)="menuOpen.set(false)">Dashboard</a>
          <a routerLink="/remessas" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" (click)="menuOpen.set(false)">Remessas</a>
          <a routerLink="/remessas/nova" routerLinkActive="active" (click)="menuOpen.set(false)">Nova remessa</a>
          <a routerLink="/rastreio" routerLinkActive="active" (click)="menuOpen.set(false)">Rastreio público</a>
        </nav>

        <button
          type="button"
          class="theme-toggle"
          (click)="theme.toggle()"
          [attr.aria-label]="theme.theme() === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'"
          [attr.aria-pressed]="theme.theme() === 'dark'"
        >
          <span aria-hidden="true">{{ theme.theme() === 'dark' ? '☀️' : '🌙' }}</span>
        </button>
      </div>
    </header>

    <main id="conteudo" class="container" tabindex="-1">
      <router-outlet />
    </main>

    <footer class="footer">
      <p>RotaLog · Projeto de portfólio com dados simulados · <a href="https://github.com/Godoy94/angular-shipment-tracker" target="_blank" rel="noopener">GitHub</a></p>
    </footer>

    <div class="toasts" role="region" aria-label="Notificações" aria-live="polite">
      @for (toast of toasts.toasts(); track toast.id) {
        <div class="toast" [class]="'toast toast--' + toast.kind">
          <span>{{ toast.message }}</span>
          <button type="button" (click)="toasts.dismiss(toast.id)" aria-label="Fechar notificação">×</button>
        </div>
      }
    </div>
  `,
  styleUrl: './shell.scss',
})
export class Shell {
  readonly theme = inject(ThemeService);
  readonly toasts = inject(ToastService);
  readonly menuOpen = signal(false);
}
