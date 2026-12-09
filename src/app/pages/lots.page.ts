import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AgroDataService } from '../core/agro-data.service';
import { Lot, LotStage } from '../core/models';

@Component({
  selector: 'app-lots-page',
  imports: [CurrencyPipe, RouterLink],
  template: `
    <section class="page-heading">
      <div>
        <span class="eyebrow">Seguimiento de cosechas</span>
        <h1>Mis lotes</h1>
        <p class="muted">Consulta cada entrega y su etapa actual.</p>
      </div>
      <a routerLink="/anunciar" class="button button-primary">＋ Anunciar entrega</a>
    </section>

    @if (loading()) {
      <section class="card loading-card"><span class="spinner"></span><span>Cargando tus lotes…</span></section>
    } @else if (error()) {
      <section class="card error-card" role="alert"><h2>No se pudieron cargar los lotes</h2><p>{{ error() }}</p></section>
    } @else {
      <section class="filter-row" aria-label="Filtrar lotes por etapa">
        <label for="stage-filter">Mostrar</label>
        <select id="stage-filter" [value]="filter()" (change)="setFilter($event)">
          <option value="todos">Todas las etapas</option>
          <option value="anunciado">Anunciado</option>
          <option value="recibido">Recibido</option>
          <option value="en_control">En control</option>
          <option value="aceptado">Aceptado</option>
          <option value="rechazado">Rechazado</option>
          <option value="cancelado">Cancelado</option>
        </select>
        <span class="muted filter-count">{{ filteredLots().length }} {{ filteredLots().length === 1 ? 'lote' : 'lotes' }}</span>
      </section>

      @if (filteredLots().length === 0) {
        <div class="card empty-state">
          <span class="empty-icon">▤</span>
          <h2>{{ lots().length === 0 ? 'Aún no tienes lotes' : 'No hay lotes en esta etapa' }}</h2>
          <p class="muted">{{ lots().length === 0 ? 'Anuncia una entrega para comenzar a seguirla.' : 'Prueba con otro filtro.' }}</p>
          @if (lots().length === 0) { <a routerLink="/anunciar" class="button button-primary">Anunciar entrega</a> }
        </div>
      } @else {
        <div class="lot-grid">
          @for (lot of filteredLots(); track lot.code) {
            <a class="card lot-card" [routerLink]="['/lote', lot.code]">
              <div class="lot-card-top">
                <span class="produce-avatar large">{{ data.getProductName(lot.productId).slice(0, 1) }}</span>
                <span class="stage-pill" [attr.data-stage]="lot.stage">{{ data.getStageLabel(lot.stage) }}</span>
              </div>
              <h2>{{ data.getProductName(lot.productId) }}</h2>
              <span class="lot-code">{{ lot.code }}</span>
              <div class="lot-meta"><span>Estimado</span><strong>{{ lot.estimatedKg }} kg</strong></div>
              <div class="lot-meta"><span>Llegada prevista</span><strong>{{ lot.expectedDate }}</strong></div>
              @if (lot.value !== undefined) {
                <div class="lot-card-value"><span>Valor acreditado</span><strong>{{ lot.value | currency:'CUP':'symbol':'1.2-2' }}</strong></div>
              } @else {
                <div class="lot-card-link">Ver seguimiento <span aria-hidden="true">→</span></div>
              }
            </a>
          }
        </div>
      }
    }
  `,
})
export class LotsPage implements OnInit {
  readonly data = inject(AgroDataService);
  readonly lots = signal<Lot[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly filter = signal<'todos' | LotStage>('todos');
  readonly filteredLots = signal<Lot[]>([]);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    this.refresh();
    this.data.lotsChanged$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.refresh());
  }

  setFilter(event: Event): void {
    this.filter.set((event.target as HTMLSelectElement).value as 'todos' | LotStage);
    this.applyFilter();
  }

  private refresh(): void {
    try {
      this.loading.set(true);
      this.error.set(null);
      this.lots.set(this.data.getMyLots());
      this.applyFilter();
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No se pudieron cargar los lotes.');
    } finally {
      this.loading.set(false);
    }
  }

  private applyFilter(): void {
    const stage = this.filter();
    this.filteredLots.set(stage === 'todos' ? this.lots() : this.lots().filter((lot) => lot.stage === stage));
  }
}
