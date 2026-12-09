import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { AgroDataService } from '../core/agro-data.service';
import { localDateString, validateExpectedDate } from '../core/lot-rules';
import { Product } from '../core/models';

@Component({
  selector: 'app-announce-page',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="page-heading">
      <div>
        <a routerLink="/lotes" class="back-link">← Mis lotes</a>
        <span class="eyebrow">Nueva entrega</span>
        <h1>Anunciar cosecha</h1>
        <p class="muted">El centro recibirá el aviso y podrás seguir cada cambio de etapa.</p>
      </div>
    </section>

    @if (loading()) {
      <section class="card loading-card"><span class="spinner"></span><span>Cargando productos…</span></section>
    } @else if (error()) {
      <section class="card error-card" role="alert"><h2>No se pudo abrir el formulario</h2><p>{{ error() }}</p></section>
    } @else {
      <form class="card announce-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="form-section-heading"><span class="step-number">1</span><div><h2>Datos de la entrega</h2><p class="muted">Completa la información estimada de tu lote.</p></div></div>

        <div class="form-field">
          <label for="product">Producto <span class="required-mark">*</span></label>
          <select id="product" formControlName="productId">
            <option value="">Selecciona un producto</option>
            @for (product of products(); track product.id) { <option [value]="product.id">{{ product.name }}</option> }
          </select>
          @if (form.controls.productId.touched && form.controls.productId.hasError('required')) { <small class="field-error">Selecciona el producto que entregarás.</small> }
        </div>

        <div class="form-grid">
          <div class="form-field">
            <label for="estimated-kg">Cantidad estimada (kg) <span class="required-mark">*</span></label>
            <input id="estimated-kg" type="number" min="0.01" step="0.01" inputmode="decimal" formControlName="estimatedKg" placeholder="Ej. 80" />
            @if (form.controls.estimatedKg.touched && form.controls.estimatedKg.hasError('required')) { <small class="field-error">Indica la cantidad estimada.</small> }
            @else if (form.controls.estimatedKg.touched && form.controls.estimatedKg.invalid) { <small class="field-error">La cantidad debe ser mayor que cero.</small> }
          </div>
          <div class="form-field">
            <label for="expected-date">Fecha prevista de llegada <span class="required-mark">*</span></label>
            <input id="expected-date" type="date" [attr.min]="today" formControlName="expectedDate" />
            @if (form.controls.expectedDate.touched && form.controls.expectedDate.hasError('required')) { <small class="field-error">Selecciona la fecha prevista.</small> }
            @else if (form.controls.expectedDate.touched && dateError()) { <small class="field-error">{{ dateError() }}</small> }
          </div>
        </div>

        <div class="form-section-heading photo-heading"><span class="step-number">2</span><div><h2>Fotos del lote <span class="muted optional-label">(opcional)</span></h2><p class="muted">Añade hasta 3 fotos desde la cámara o la galería.</p></div></div>
        <div class="photo-grid">
          @for (photo of photos(); track $index) {
            <div class="photo-preview"><img [src]="photo" alt="Foto adjunta del lote" /><button type="button" class="remove-photo" (click)="removePhoto($index)" [attr.aria-label]="'Quitar foto ' + ($index + 1)">×</button></div>
          }
          @if (photos().length < 3) {
            <button type="button" class="photo-add" (click)="addPhoto()" [disabled]="takingPhoto()"><span>＋</span><strong>{{ takingPhoto() ? 'Abriendo cámara…' : 'Añadir foto' }}</strong><small>Cámara o galería</small></button>
          }
        </div>
        @if (photoError()) { <p class="field-error" role="alert">{{ photoError() }}</p> }

        @if (submitError()) { <div class="inline-alert" role="alert">{{ submitError() }}</div> }
        <div class="form-actions">
          <a routerLink="/lotes" class="button button-quiet">Cancelar</a>
          <button type="submit" class="button button-primary" [disabled]="submitting()">{{ submitting() ? 'Guardando aviso…' : 'Anunciar entrega' }}</button>
        </div>
      </form>
    }
  `,
})
export class AnnouncePage {
  private readonly data = inject(AgroDataService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  readonly today = localDateString();
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly products = signal<Product[]>([]);
  readonly photos = signal<string[]>([]);
  readonly photoError = signal<string | null>(null);
  readonly submitError = signal<string | null>(null);
  readonly takingPhoto = signal(false);
  readonly submitting = signal(false);
  readonly form = this.fb.group({
    productId: ['', Validators.required],
    estimatedKg: [null as number | null, [Validators.required, Validators.min(0.01)]],
    expectedDate: ['', Validators.required],
  });

  constructor() {
    try {
      this.products.set(this.data.getProducts());
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No se pudieron cargar los productos.');
    } finally {
      this.loading.set(false);
    }
  }

  dateError(): string | null {
    const date = this.form.controls.expectedDate.value;
    return date ? validateExpectedDate(date, this.today) : null;
  }

  async addPhoto(): Promise<void> {
    this.photoError.set(null);
    this.takingPhoto.set(true);
    try {
      const photo = await Camera.getPhoto({
        quality: 45,
        width: 900,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Prompt,
        promptLabelHeader: 'Foto del lote',
        promptLabelPhoto: 'Elegir de galería',
        promptLabelPicture: 'Tomar foto',
      });
      if (photo.dataUrl) {
        this.photos.update((items) => [...items, photo.dataUrl!].slice(0, 3));
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No se pudo añadir la foto.';
      if (!/cancel/i.test(message)) {
        this.photoError.set(message);
      }
    } finally {
      this.takingPhoto.set(false);
    }
  }

  removePhoto(index: number): void {
    this.photos.update((items) => items.filter((_, position) => position !== index));
  }

  async submit(): Promise<void> {
    this.submitError.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid || this.dateError()) {
      return;
    }
    this.submitting.set(true);
    try {
      const lot = await this.data.announceLot({
        productId: this.form.controls.productId.value ?? '',
        estimatedKg: Number(this.form.controls.estimatedKg.value),
        expectedDate: this.form.controls.expectedDate.value ?? '',
        photos: this.photos(),
      });
      await this.router.navigate(['/lote', lot.code]);
    } catch (error) {
      this.submitError.set(error instanceof Error ? error.message : 'No se pudo anunciar la entrega.');
    } finally {
      this.submitting.set(false);
    }
  }
}
