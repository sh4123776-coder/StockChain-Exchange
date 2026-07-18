import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../core/auth.service';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `<section class="password-page">
    <form [formGroup]="form" (ngSubmit)="submit()">
      <span class="mark"><i class="bi bi-key"></i></span>
      <p class="eyebrow">SÉCURITÉ DU COMPTE</p>
      <h1>Choisissez votre mot de passe</h1>
      <p class="muted">Le mot de passe temporaire doit être remplacé avant toute opération.</p>
      @if (error()) { <div class="alert">{{ error() }}</div> }
      <label>Mot de passe actuel<input type="password" formControlName="currentPassword" /></label>
      <label>Nouveau mot de passe<input type="password" formControlName="newPassword" /></label>
      <label>Confirmation<input type="password" formControlName="confirmation" /></label>
      <small>12 caractères minimum. Utilisez une phrase de passe unique.</small>
      <button [disabled]="form.invalid || loading()">{{ loading() ? 'Enregistrement…' : 'Sécuriser mon compte' }}</button>
    </form>
  </section>`,
  styles: [`
    :host { display:block; } .password-page { min-height:100vh; display:grid; place-items:center; padding:30px; background:radial-gradient(circle at 20% 10%,#1a80673b,transparent 35%),#071f21; }
    form { width:min(460px,100%); background:#fff; border-radius:18px; padding:38px; box-shadow:0 30px 80px #0006; }
    .mark { width:48px;height:48px;display:grid;place-items:center;border-radius:13px;background:#dff8ec;color:#08754e;font-size:22px; }
    .eyebrow { color:#139a68;font-size:10px;font-weight:800;letter-spacing:1.7px;margin:25px 0 6px; } h1{font-size:29px;letter-spacing:-1px;margin:0 0 8px}.muted{color:#6e7e7b;font-size:13px;margin-bottom:26px}
    label{display:block;font-size:12px;font-weight:700;margin:15px 0}input{display:block;width:100%;margin-top:7px;padding:12px;border:1px solid #d8e3e0;border-radius:9px}small{color:#778582}
    button{width:100%;border:0;border-radius:9px;background:#0a493d;color:white;padding:13px;margin-top:24px;font-weight:750}button:disabled{opacity:.55}.alert{background:#fff0f0;color:#a92a2a;padding:10px;border-radius:8px;font-size:12px;margin-bottom:16px}
  `],
})
export class ChangePasswordComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly form = this.fb.nonNullable.group({
    currentPassword: ['', Validators.required],
    newPassword: ['', [Validators.required, Validators.minLength(12)]],
    confirmation: ['', Validators.required],
  });
  submit(): void {
    const value = this.form.getRawValue();
    if (this.form.invalid) return;
    if (value.newPassword !== value.confirmation) {
      this.error.set('La confirmation ne correspond pas au nouveau mot de passe.');
      return;
    }
    this.loading.set(true);
    this.auth.changePassword(value.currentPassword, value.newPassword).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: () => this.router.navigateByUrl('/tableau-de-bord'),
      error: (e) => this.error.set(e.error?.detail ?? 'Le mot de passe n’a pas pu être modifié.'),
    });
  }
}
