import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AgroDataService } from '../core/agro-data.service';
import { AccountSummary, Payment } from '../core/models';

@Component({
  selector: 'app-account-page',
  imports: [CurrencyPipe, DatePipe, RouterLink],
  template: `
    <section class="page-heading">
      <div>
        <span class="eyebrow">Resumen personal</span>
        <h1>Hola, {{ data.producer()?.name?.split(' ')?.[0] }}</h1>
        <p class="muted">Así va tu cuenta en el centro de acopio.</p>
      </div>
      <a routerLink="/anunciar" class="button button-primary">＋ Anunciar entrega</a>
    </section>

    @if (loading()) {
      <section class="card loading-card"><span class="spinner"></span><span>Cargando tu cuenta…</span></section>
    } @else if (error()) {
      <section class="card error-card" role="alert"><h2>No se pudo cargar tu cuenta</h2><p>{{ error() }}</p></section>
    } @else {
      <section class="summary-grid" aria-label="Resumen de cuenta">
        <article class="summary-card">
          <span class="summary-icon green">↗</span>
          <span class="summary-label">Total acreditado</span>
          <strong>{{ summary().credited | currency:'CUP':'symbol':'1.2-2' }}</strong>
          <span class="summary-note">Lotes aceptados</span>
        </article>
        <article class="summary-card">
          <span class="summary-icon blue">✓</span>
          <span class="summary-label">Total pagado</span>
          <strong>{{ summary().paid | currency:'CUP':'symbol':'1.2-2' }}</strong>
          <span class="summary-note">Pagos registrados</span>
        </article>
        <article class="summary-card balance-card">
          <span class="summary-icon amber">◷</span>
          <span class="summary-label">Saldo pendiente</span>
          <strong>{{ summary().balance | currency:'CUP':'symbol':'1.2-2' }}</strong>
          <span class="summary-note">A tu favor</span>
        </article>
      </section>

      <section class="section-block">
        <div class="section-heading">
          <div><span class="eyebrow">Actividad reciente</span><h2>Últimos lotes</h2></div>
          <a routerLink="/lotes" class="text-link">Ver todos <span aria-hidden="true">→</span></a>
        </div>
        @if (lots().length === 0) {
          <div class="card empty-state"><span class="empty-icon">▤</span><h3>Aún no tienes entregas</h3><p class="muted">Anuncia tu primera cosecha para seguir su recorrido.</p><a routerLink="/anunciar" class="button button-primary">Anunciar entrega</a></div>
        } @else {
          <div class="card recent-list">
            @for (lot of lots(); track lot.code) {
              <a class="recent-row" [routerLink]="['/lote', lot.code]">
                <span class="produce-avatar">{{ data.getProductName(lot.productId).slice(0, 1) }}</span>
                <span class="recent-info"><strong>{{ data.getProductName(lot.productId) }}</strong><small>{{ lot.code }} · {{ lot.estimatedKg }} kg estimados</small></span>
                <span class="stage-pill" [attr.data-stage]="lot.stage">{{ data.getStageLabel(lot.stage) }}</span>
                <span class="row-arrow" aria-hidden="true">›</span>
              </a>
            }
          </div>
        }
      </section>

      <section class="section-block">
        <div class="section-heading"><div><span class="eyebrow">Movimientos</span><h2>Historial de pagos</h2></div></div>
        @if (payments().length === 0) {
          <div class="card empty-state compact"><p class="muted">Los pagos que recibas aparecerán aquí.</p></div>
        } @else {
          <div class="card payment-list">
            @for (payment of payments(); track payment.id) {
              <div class="payment-row">
                <span class="payment-symbol">↓</span>
                <span class="recent-info"><strong>{{ payment.note }}</strong><small>{{ payment.id }} · {{ payment.paidAt | date:'mediumDate' }}</small></span>
                <strong class="payment-amount">+{{ payment.amount | currency:'CUP':'symbol':'1.2-2' }}</strong>
              </div>
            }
          </div>
        }
      </section>
    }
  `,
})
export class AccountPage implements OnInit {
  readonly data = inject(AgroDataService);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly summary = signal<AccountSummary>({ credited: 0, paid: 0, balance: 0 });
  readonly lots = signal<ReturnType<AgroDataService['getMyLots']>>([]);
  readonly payments = signal<Payment[]>([]);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    this.refresh();
    this.data.lotsChanged$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.refresh());
  }

  private refresh(): void {
    try {
      this.loading.set(true);
      this.error.set(null);
      this.summary.set(this.data.getAccountSummary());
      this.lots.set(this.data.getMyLots().slice(0, 3));
      this.payments.set(this.data.getMyPayments());
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No se pudo cargar la cuenta.');
    } finally {
      this.loading.set(false);
    }
  }
}
