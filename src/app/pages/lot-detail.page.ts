import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AgroDataService } from '../core/agro-data.service';
import { Lot } from '../core/models';

@Component({
  selector: 'app-lot-detail-page',
  imports: [CurrencyPipe, DatePipe, RouterLink],
  template: `
    <section class="page-heading detail-heading">
      <div>
        <a routerLink="/lotes" class="back-link">← Volver a mis lotes</a>
        <span class="eyebrow">Detalle del lote</span>
        @if (lot()) { <h1>{{ data.getProductName(lot()!.productId) }}</h1><p class="muted">{{ lot()!.code }}</p> }
      </div>
      @if (lot()) { <span class="stage-pill large-pill" [attr.data-stage]="lot()!.stage">{{ data.getStageLabel(lot()!.stage) }}</span> }
    </section>

    @if (loading()) {
      <section class="card loading-card"><span class="spinner"></span><span>Cargando detalle…</span></section>
    } @else if (error()) {
      <section class="card error-card" role="alert"><h2>No se pudo cargar el lote</h2><p>{{ error() }}</p><a routerLink="/lotes" class="button button-quiet">Volver a mis lotes</a></section>
    } @else if (lot(); as item) {
      <div class="detail-grid">
        <div class="detail-main">
          <section class="card detail-card">
            <div class="section-heading"><div><span class="eyebrow">Recorrido</span><h2>Etapas del lote</h2></div></div>
            <ol class="timeline">
              @for (event of item.timeline; track event.at + event.stage; let last = $last) {
                <li class="timeline-item" [class.last]="last">
                  <span class="timeline-marker" [attr.data-stage]="event.stage">{{ last ? '✓' : '' }}</span>
                  <span class="timeline-copy"><strong>{{ data.getStageLabel(event.stage) }}</strong><small>{{ event.at | date:'medium' }}</small></span>
                  @if (!last) { <span class="timeline-line"></span> }
                </li>
              }
            </ol>
            @if (item.stage === 'anunciado') {
              <div class="detail-actions">
                @if (cancelMessage()) { <p class="inline-alert" role="alert">{{ cancelMessage() }}</p> }
                <button class="button button-danger-outline" type="button" (click)="cancel()" [disabled]="cancelling()">Cancelar anuncio</button>
                <small class="muted">Solo puedes cancelar antes de que el centro reciba el lote.</small>
              </div>
            }
          </section>
          @if (item.photos.length > 0) {
            <section class="card detail-card">
              <div class="section-heading"><div><span class="eyebrow">Registro visual</span><h2>Fotos del lote</h2></div></div>
              <div class="detail-photos">@for (photo of item.photos; track $index) { <img [src]="photo" alt="Foto del lote" /> }</div>
            </section>
          }
        </div>
        <aside class="card detail-card facts-card">
          <span class="eyebrow">Resumen de entrega</span>
          <div class="fact-row"><span>Estimado</span><strong>{{ item.estimatedKg }} kg</strong></div>
          <div class="fact-row"><span>Llegada prevista</span><strong>{{ item.expectedDate }}</strong></div>
          @if (item.grossWeight !== undefined && item.tareWeight !== undefined) {
            <div class="fact-row"><span>Peso bruto</span><strong>{{ item.grossWeight }} kg</strong></div>
            <div class="fact-row"><span>Recipiente</span><strong>{{ item.tareWeight }} kg</strong></div>
            <div class="fact-row emphasized"><span>Peso neto</span><strong>{{ data.getNetWeight(item) }} kg</strong></div>
          }
          @if (item.quality) { <div class="fact-row"><span>Calidad</span><strong class="quality-mark">{{ item.quality }}</strong></div> }
          @if (item.pricePerKg !== undefined) { <div class="fact-row"><span>Precio por kg</span><strong>{{ item.pricePerKg | currency:'CUP':'symbol':'1.2-2' }}</strong></div> }
          @if (item.value !== undefined) { <div class="value-box"><span>Valor acreditado</span><strong>{{ item.value | currency:'CUP':'symbol':'1.2-2' }}</strong></div> }
          @if (item.stage === 'rechazado') {
            <div class="rejection-box"><strong>Motivo del rechazo</strong><p>{{ item.rejectionReason }}</p></div>
          }
          <a routerLink="/centro" class="text-link center-link">Abrir simulador del centro →</a>
        </aside>
      </div>
    }
  `,
})
export class LotDetailPage implements OnInit {
  readonly data = inject(AgroDataService);
  readonly lot = signal<Lot | undefined>(undefined);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly cancelMessage = signal<string | null>(null);
  readonly cancelling = signal(false);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private code = '';

  ngOnInit(): void {
    this.code = this.route.snapshot.paramMap.get('codigo') ?? '';
    this.refresh();
    this.data.lotsChanged$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.refresh());
  }

  async cancel(): Promise<void> {
    if (!window.confirm('¿Cancelar este anuncio? El historial del lote se conservará.')) {
      return;
    }
    this.cancelMessage.set(null);
    this.cancelling.set(true);
    try {
      await this.data.cancelLot(this.code);
    } catch (error) {
      this.cancelMessage.set(error instanceof Error ? error.message : 'No se pudo cancelar el anuncio.');
    } finally {
      this.cancelling.set(false);
    }
  }

  private refresh(): void {
    try {
      this.loading.set(true);
      this.error.set(null);
      const item = this.data.getLot(this.code);
      if (!item) {
        this.error.set('No existe un lote con ese código en tu historial.');
      }
      this.lot.set(item);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No se pudo cargar el lote.');
    } finally {
      this.loading.set(false);
    }
  }
}
