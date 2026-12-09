import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { Capacitor, PluginListenerHandle } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AgroDataService } from '../core/agro-data.service';
import { NetworkService } from '../core/network.service';

@Component({
  selector: 'app-shell-page',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="shell">
      <header class="topbar">
        <a class="wordmark" routerLink="/cuenta" aria-label="AgroAcopio, inicio">
          <span class="brand-mark">A</span>
          <span>Agro<span class="brand-accent">Acopio</span></span>
        </a>
        <div class="topbar-actions">
          <span class="connection-pill" [class.offline]="!network.connected()" [attr.title]="network.error()">
            <span class="connection-dot"></span>
            {{ network.error() ? 'Estado desconocido' : network.connected() ? 'En línea' : 'Sin conexión' }}
          </span>
          <a class="icon-button center-shortcut" routerLink="/centro" aria-label="Abrir simulador del centro" title="Simulador del centro">⌂</a>
          <button class="icon-button" type="button" (click)="toggleTheme()" [attr.aria-label]="data.darkMode() ? 'Activar tema claro' : 'Activar tema oscuro'">
            {{ data.darkMode() ? '☀' : '◐' }}
          </button>
          <button class="avatar-button" type="button" (click)="logout()" aria-label="Cerrar sesión">
            {{ data.producer()?.name?.slice(0, 1) }}
          </button>
        </div>
      </header>

      <main class="page-frame">
        @if (shellError()) { <div class="inline-alert shell-alert" role="alert">{{ shellError() }}</div> }
        <router-outlet />
      </main>

      <nav class="bottom-nav" aria-label="Navegación principal">
        <a routerLink="/cuenta" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">
          <span aria-hidden="true">◉</span><span>Mi cuenta</span>
        </a>
        <a routerLink="/lotes" routerLinkActive="active">
          <span aria-hidden="true">▤</span><span>Mis lotes</span>
        </a>
        <a routerLink="/precios" routerLinkActive="active">
          <span aria-hidden="true">₱</span><span>Precios</span>
        </a>
      </nav>
    </div>
  `,
})
export class ShellPage implements OnInit {
  readonly data = inject(AgroDataService);
  readonly network = inject(NetworkService);
  readonly shellError = signal<string | null>(null);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private backListener?: PluginListenerHandle;

  ngOnInit(): void {
    if (Capacitor.isNativePlatform()) {
      void CapacitorApp.addListener('backButton', () => {
        const path = this.router.url;
        if (path.startsWith('/lote/')) {
          void this.router.navigateByUrl('/lotes');
        } else if (path !== '/cuenta') {
          void this.router.navigateByUrl('/cuenta');
        } else {
          void CapacitorApp.exitApp();
        }
      }).then((listener) => {
        this.backListener = listener;
      });
      this.destroyRef.onDestroy(() => {
        void this.backListener?.remove();
      });
    }
  }

  async logout(): Promise<void> {
    this.shellError.set(null);
    try {
      await this.data.logout();
      await this.router.navigateByUrl('/login');
    } catch (error) {
      this.shellError.set(error instanceof Error ? error.message : 'No se pudo cerrar la sesión.');
    }
  }

  async toggleTheme(): Promise<void> {
    this.shellError.set(null);
    try {
      await this.data.toggleTheme();
    } catch (error) {
      this.shellError.set(error instanceof Error ? error.message : 'No se pudo guardar el tema.');
    }
  }
}
