import { Component, inject, OnInit, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AgroDataService } from '../core/agro-data.service';
import { PriceListItem } from '../core/models';

@Component({
  selector: 'app-prices-page',
  imports: [CurrencyPipe, RouterLink],
  template: `
    <section class="page-heading">
      <div>
        <span class="eyebrow">Transparencia de precios</span>
        <h1>Precios vigentes</h1>
        <p class="muted">El valor final depende del peso neto y la calidad asignada en el centro.</p>
      </div>
      <a routerLink="/anunciar" class="button button-primary">＋ Anunciar entrega</a>
    </section>

    @if (loading()) {
      <section class="card loading-card"><span class="spinner"></span><span>Cargando precios…</span></section>
    } @else if (error()) {
      <section class="card error-card" role="alert"><h2>No se pudieron cargar los precios</h2><p>{{ error() }}</p></section>
    } @else if (prices().length === 0) {
      <section class="card empty-state"><h2>No hay precios registrados</h2><p class="muted">Los productos aparecerán aquí cuando estén disponibles.</p></section>
    } @else {
      <section class="price-grid">
        @for (item of prices(); track item.productId) {
          <article class="card price-card">
            <div class="price-card-heading">
              <span class="produce-avatar large">{{ item.productName.slice(0, 1) }}</span>
              <div><h2>{{ item.productName }}</h2><small>Precio base por kilo</small></div>
            </div>
            <div class="base-price">{{ item.pricePerKg | currency:'CUP':'symbol':'1.2-2' }}<small> / kg</small></div>
            <div class="quality-list">
              <div class="quality-row"><span class="quality-badge quality-a">A</span><span>Calidad A <small>({{ item.qualityFactors.A * 100 }}%)</small></span><strong>{{ item.qualityPrices.A | currency:'CUP':'symbol':'1.2-2' }}</strong></div>
              <div class="quality-row"><span class="quality-badge quality-b">B</span><span>Calidad B <small>({{ item.qualityFactors.B * 100 }}%)</small></span><strong>{{ item.qualityPrices.B | currency:'CUP':'symbol':'1.2-2' }}</strong></div>
              <div class="quality-row"><span class="quality-badge quality-c">C</span><span>Calidad C <small>({{ item.qualityFactors.C * 100 }}%)</small></span><strong>{{ item.qualityPrices.C | currency:'CUP':'symbol':'1.2-2' }}</strong></div>
            </div>
          </article>
        }
      </section>
      <p class="price-note"><span aria-hidden="true">ⓘ</span> El precio por kilo queda fijado al aceptar el lote. Los lotes ya aceptados no cambian aunque se actualice esta lista.</p>
    }
  `,
})
export class PricesPage implements OnInit {
  private readonly data = inject(AgroDataService);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly prices = signal<PriceListItem[]>([]);

  ngOnInit(): void {
    try {
      this.prices.set(this.data.getPriceList());
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No se pudieron cargar los precios.');
    } finally {
      this.loading.set(false);
    }
  }
}
