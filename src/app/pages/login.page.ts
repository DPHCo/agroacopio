import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AgroDataService } from '../core/agro-data.service';

@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule],
  template: `
    <main class="login-page">
      <section class="login-card">
        <div class="brand-mark" aria-hidden="true">A</div>
        <span class="eyebrow">Centro de acopio</span>
        <h1>AgroAcopio</h1>
        <p class="muted">Consulta tus entregas y mantén el control de tu cosecha.</p>

        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <label for="producer-code">Código de productor</label>
          <input id="producer-code" formControlName="code" autocomplete="username" placeholder="Ej. P001" />
          @if (form.controls.code.touched && form.controls.code.hasError('required')) {
            <small class="field-error">El código es obligatorio.</small>
          } @else if (form.controls.code.touched && form.controls.code.hasError('unknown')) {
            <small class="field-error">No existe un productor con ese código.</small>
          }

          <label for="producer-pin">PIN de 4 dígitos</label>
          <input
            id="producer-pin"
            formControlName="pin"
            type="password"
            inputmode="numeric"
            maxlength="4"
            autocomplete="current-password"
            placeholder="••••"
          />
          @if (form.controls.pin.touched && form.controls.pin.hasError('required')) {
            <small class="field-error">El PIN es obligatorio.</small>
          } @else if (form.controls.pin.touched && form.controls.pin.invalid) {
            <small class="field-error">Escribe un PIN de 4 dígitos.</small>
          } @else if (form.controls.pin.touched && form.controls.pin.hasError('incorrect')) {
            <small class="field-error">El PIN no coincide con este productor.</small>
          }

          @if (submitError()) {
            <div class="inline-alert" role="alert">{{ submitError() }}</div>
          }
          <button class="button button-primary button-full" type="submit" [disabled]="submitting()">
            {{ submitting() ? 'Validando…' : 'Entrar a mi cuenta' }}
          </button>
        </form>
        <p class="login-hint">Datos de demostración disponibles en el README.</p>
      </section>
    </main>
  `,
})
export class LoginPage {
  private readonly data = inject(AgroDataService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  readonly submitting = signal(false);
  readonly submitError = signal<string | null>(null);
  readonly form = this.fb.group({
    code: ['', Validators.required],
    pin: ['', [Validators.required, Validators.pattern(/^\d{4}$/)]],
  });

  async submit(): Promise<void> {
    this.submitError.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      return;
    }
    this.submitting.set(true);
    this.form.controls.code.setErrors(null);
    this.form.controls.pin.setErrors(null);
    try {
      const result = await this.data.login(this.form.controls.code.value ?? '', this.form.controls.pin.value ?? '');
      if (result === 'unknown-code') {
        this.form.controls.code.setErrors({ unknown: true });
        return;
      }
      if (result === 'invalid-pin') {
        this.form.controls.pin.setErrors({ incorrect: true });
        return;
      }
      await this.router.navigateByUrl('/cuenta');
    } catch (error) {
      this.submitError.set(error instanceof Error ? error.message : 'No se pudo iniciar sesión.');
    } finally {
      this.submitting.set(false);
    }
  }
}
