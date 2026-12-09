import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AgroDataService } from '../core/agro-data.service';
import { Lot, Quality } from '../core/models';

@Component({
  selector: 'app-center-page',
  imports: [CurrencyPipe, ReactiveFormsModule],
  template: `
    <section class="page-heading">
      <div><span class="eyebrow">Herramienta de demostración</span><h1>Simulador del centro</h1><p class="muted">Ejecuta las acciones del personal y completa el ciclo del lote.</p></div>
      <span class="demo-badge"><span></span> Modo demostración</span>
    </section>

    @if (loading()) {
      <section class="card loading-card"><span class="spinner"></span><span>Cargando lotes del centro…</span></section>
    } @else if (error()) {
      <section class="card error-card" role="alert"><h2>No se pudo cargar el simulador</h2><p>{{ error() }}</p></section>
    } @else {
      <div class="center-layout">
        <section class="card center-control">
          <div class="section-heading"><div><span class="eyebrow">Recepción y control</span><h2>Selecciona un lote</h2></div></div>
          @if (lots().length === 0) {
            <div class="empty-state compact"><span class="empty-icon">⌂</span><h3>No hay lotes para procesar</h3><p class="muted">Anuncia una entrega desde Mis lotes para iniciar la demostración.</p></div>
          } @else {
            <div class="form-field">
              <label for="center-lot">Lote del productor</label>
              <select id="center-lot" [value]="selectedCode()" (change)="selectLot($event)">
                @for (lot of lots(); track lot.code) { <option [value]="lot.code">{{ lot.code }} · {{ data.getProductName(lot.productId) }} · {{ data.getStageLabel(lot.stage) }}</option> }
              </select>
            </div>
            @if (selectedLot(); as lot) {
              <div class="selected-lot-summary">
                <span class="produce-avatar">{{ data.getProductName(lot.productId).slice(0, 1) }}</span>
                <div><strong>{{ data.getProductName(lot.productId) }}</strong><small>{{ lot.estimatedKg }} kg estimados · llegada {{ lot.expectedDate }}</small></div>
                <span class="stage-pill" [attr.data-stage]="lot.stage">{{ data.getStageLabel(lot.stage) }}</span>
              </div>

              @if (lot.stage === 'anunciado') {
                <div class="action-panel">
                  <h3>1. Recibir y pesar</h3>
                  <p class="muted">Registra el peso bruto y el peso del recipiente.</p>
                  <form [formGroup]="receiveForm" (ngSubmit)="receive()" novalidate>
                    <div class="form-grid">
                        <div class="form-field"><label for="gross-weight">Peso bruto (kg)</label><input id="gross-weight" type="number" step="0.01" min="0.01" formControlName="grossWeight" />@if (receiveForm.controls.grossWeight.touched && receiveForm.controls.grossWeight.invalid) { <small class="field-error">Indica un peso bruto válido.</small> }</div>
                        <div class="form-field"><label for="tare-weight">Recipiente (kg)</label><input id="tare-weight" type="number" step="0.01" min="0" formControlName="tareWeight" />@if (receiveForm.controls.tareWeight.touched && receiveForm.controls.tareWeight.invalid) { <small class="field-error">El recipiente debe ser cero o mayor.</small> }</div>
                    </div>
                    @if (receiveError()) { <small class="field-error" role="alert">{{ receiveError() }}</small> }
                    <button class="button button-primary" type="submit" [disabled]="busy()">Registrar recepción</button>
                  </form>
                </div>
              } @else if (lot.stage === 'recibido') {
                <div class="action-panel">
                  <h3>2. Iniciar revisión</h3>
                  <p class="muted">Peso neto calculado: <strong>{{ data.getNetWeight(lot) }} kg</strong></p>
                  <button class="button button-primary" type="button" (click)="startControl()" [disabled]="busy()">Pasar a control de calidad</button>
                </div>
              } @else if (lot.stage === 'en_control') {
                <div class="action-panel">
                  <h3>3. Registrar resultado</h3>
                  <div class="form-field"><label for="quality">Calidad asignada</label><select id="quality" [value]="quality()" (change)="selectQuality($event)"><option value="A">A · 100 % del precio</option><option value="B">B · 70 % del precio</option><option value="C">C · 40 % del precio</option></select></div>
                  <button class="button button-primary" type="button" (click)="accept()" [disabled]="busy()">Aceptar lote</button>
                  <div class="reject-divider"><span>o si no pasa el control</span></div>
                  <div class="form-field"><label for="rejection-reason">Motivo del rechazo</label><textarea id="rejection-reason" rows="2" [value]="rejectionReason()" (input)="setReason($event)" placeholder="Describe brevemente el motivo"></textarea></div>
                  <button class="button button-danger-outline" type="button" (click)="reject()" [disabled]="busy()">Rechazar lote</button>
                </div>
              } @else if (lot.stage === 'aceptado') {
                <div class="terminal-panel success-panel"><span class="success-icon">✓</span><div><strong>Lote aceptado</strong><p>Valor acreditado: {{ lot.value | currency:'CUP':'symbol':'1.2-2' }} · {{ lot.quality }} · {{ lot.pricePerKg | currency:'CUP':'symbol':'1.2-2' }}/kg</p></div></div>
              } @else {
                <div class="terminal-panel"><strong>{{ data.getStageLabel(lot.stage) }}</strong><p>{{ lot.stage === 'rechazado' ? lot.rejectionReason : 'Este lote conserva su historial y no admite más cambios.' }}</p></div>
              }
            }
          }
          @if (actionError()) { <div class="inline-alert" role="alert">{{ actionError() }}</div> }
        </section>

        <section class="card center-payment">
          <div class="section-heading"><div><span class="eyebrow">Cuenta del productor</span><h2>Registrar pago</h2></div><span class="payment-symbol">↓</span></div>
          <p class="muted">El pago se añade al historial de la cuenta local del productor actual.</p>
          <form [formGroup]="paymentForm" (ngSubmit)="registerPayment()" novalidate>
            <div class="form-field"><label for="payment-amount">Importe (CUP)</label><input id="payment-amount" type="number" min="0.01" step="0.01" formControlName="amount" placeholder="Ej. 5000" />@if (paymentForm.controls.amount.touched && paymentForm.controls.amount.invalid) { <small class="field-error">El importe debe ser mayor que cero.</small> }</div>
            <div class="form-field"><label for="payment-note">Nota (opcional)</label><input id="payment-note" formControlName="note" placeholder="Ej. Pago parcial" /></div>
            @if (paymentError()) { <div class="inline-alert" role="alert">{{ paymentError() }}</div> }
            @if (paymentSuccess()) { <div class="success-message" role="status">{{ paymentSuccess() }}</div> }
            <button type="submit" class="button button-secondary button-full" [disabled]="busy()">Guardar pago</button>
          </form>
        </section>
      </div>
      <p class="center-disclaimer">Las acciones del simulador respetan las mismas transiciones disponibles en el centro. Los lotes no se eliminan del historial.</p>
    }
  `,
})
export class CenterPage implements OnInit {
  readonly data = inject(AgroDataService);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly lots = signal<Lot[]>([]);
  readonly selectedCode = signal('');
  readonly selectedLot = signal<Lot | undefined>(undefined);
  readonly quality = signal<Quality>('A');
  readonly rejectionReason = signal('');
  readonly actionError = signal<string | null>(null);
  readonly receiveError = signal<string | null>(null);
  readonly paymentError = signal<string | null>(null);
  readonly paymentSuccess = signal<string | null>(null);
  readonly busy = signal(false);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly receiveForm = this.fb.group({
    grossWeight: [null as number | null, [Validators.required, Validators.min(0.01)]],
    tareWeight: [0, [Validators.required, Validators.min(0)]],
  });
  readonly paymentForm = this.fb.group({
    amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
    note: [''],
  });

  ngOnInit(): void {
    this.refresh();
    this.data.lotsChanged$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.refresh());
  }

  selectLot(event: Event): void {
    this.selectedCode.set((event.target as HTMLSelectElement).value);
    this.refreshSelected();
    this.actionError.set(null);
  }

  selectQuality(event: Event): void {
    this.quality.set((event.target as HTMLSelectElement).value as Quality);
  }

  setReason(event: Event): void {
    this.rejectionReason.set((event.target as HTMLTextAreaElement).value);
  }

  async receive(): Promise<void> {
    this.receiveError.set(null);
    this.receiveForm.markAllAsTouched();
    if (this.receiveForm.invalid || !this.selectedCode()) {
      return;
    }
    await this.runAction(() =>
      this.data.receiveLot(
        this.selectedCode(),
        Number(this.receiveForm.controls.grossWeight.value),
        Number(this.receiveForm.controls.tareWeight.value),
      ),
    );
  }

  async startControl(): Promise<void> {
    await this.runAction(() => this.data.startControl(this.selectedCode()));
  }

  async accept(): Promise<void> {
    await this.runAction(() => this.data.acceptLot(this.selectedCode(), this.quality()));
  }

  async reject(): Promise<void> {
    await this.runAction(() => this.data.rejectLot(this.selectedCode(), this.rejectionReason()));
  }

  async registerPayment(): Promise<void> {
    this.paymentError.set(null);
    this.paymentSuccess.set(null);
    this.paymentForm.markAllAsTouched();
    if (this.paymentForm.invalid) {
      return;
    }
    this.busy.set(true);
    try {
      await this.data.registerPayment(Number(this.paymentForm.controls.amount.value), this.paymentForm.controls.note.value ?? '');
      this.paymentSuccess.set('Pago guardado en el historial.');
      this.paymentForm.reset({ amount: null, note: '' });
    } catch (error) {
      this.paymentError.set(error instanceof Error ? error.message : 'No se pudo registrar el pago.');
    } finally {
      this.busy.set(false);
    }
  }

  private async runAction(action: () => Promise<void>): Promise<void> {
    this.actionError.set(null);
    this.receiveError.set(null);
    this.busy.set(true);
    try {
      await action();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No se pudo completar la acción.';
      if (this.selectedLot()?.stage === 'anunciado') {
        this.receiveError.set(message);
      } else {
        this.actionError.set(message);
      }
    } finally {
      this.busy.set(false);
    }
  }

  private refresh(): void {
    try {
      this.loading.set(true);
      this.error.set(null);
      this.lots.set(this.data.getMyLots());
      const selectedStillExists = this.lots().some((lot) => lot.code === this.selectedCode());
      if (!selectedStillExists) {
        this.selectedCode.set(this.lots()[0]?.code ?? '');
      }
      this.refreshSelected();
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No se pudieron cargar los lotes.');
    } finally {
      this.loading.set(false);
    }
  }

  private refreshSelected(): void {
    const selected = this.lots().find((lot) => lot.code === this.selectedCode());
    this.selectedLot.set(selected);
    if (selected?.stage === 'anunciado' && this.receiveForm.pristine) {
      this.receiveForm.patchValue({
        grossWeight: selected.estimatedKg,
        tareWeight: 0,
      });
    }
  }
}
