import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../core/auth.service';
@Component({
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `<section class="register">
    <div class="card">
      <a routerLink="/connexion" class="back"><i class="bi bi-arrow-left"></i> Connexion</a>
      <div class="mark"><i class="bi bi-person-plus"></i></div>
      <p class="eyebrow">ESPACE INVESTISSEUR</p>
      <h1>Créez votre portefeuille</h1>
      <p class="muted">Votre compte sera prêt pour explorer les offres disponibles.</p>
      @if (error()) {
        <div class="alert">{{ error() }}</div>
      }
      <form [formGroup]="form" (ngSubmit)="submit()">
        <label>Nom complet<input formControlName="name" placeholder="Votre nom" /></label
        ><label
          >Adresse e-mail<input
            type="email"
            formControlName="email"
            placeholder="vous@exemple.tn" /></label
        ><label
          >Mot de passe<input
            type="password"
            formControlName="password"
            placeholder="10 caractères minimum" /></label
        ><button [disabled]="form.invalid || loading()">
          {{ loading() ? 'Création…' : 'Créer mon compte' }}
        </button>
      </form>
    </div>
  </section>`,
  styles: [
    `
      .register {
        min-height: 100vh;
        display: grid;
        place-items: center;
        padding: 30px;
        background: radial-gradient(circle at 20% 0, #5cdba633, transparent 30%), #071e20;
      }
      .card {
        position: relative;
        width: min(500px, 100%);
        background: #fff;
        border-radius: 22px;
        padding: 48px;
        box-shadow: 0 30px 100px #0008;
      }
      .back {
        position: absolute;
        top: 25px;
        right: 30px;
        color: #4f6561;
        text-decoration: none;
        font-size: 13px;
      }
      .mark {
        width: 52px;
        height: 52px;
        border-radius: 14px;
        display: grid;
        place-items: center;
        background: #dff9ee;
        color: #08734e;
        font-size: 24px;
      }
      .eyebrow {
        font-size: 11px;
        letter-spacing: 2px;
        color: #0b9c66;
        font-weight: 800;
        margin: 28px 0 8px;
      }
      h1 {
        font-size: 34px;
        letter-spacing: -1.2px;
        margin: 0;
      }
      .muted {
        color: #687976;
        margin: 8px 0 28px;
      }
      label {
        display: block;
        font-size: 13px;
        font-weight: 700;
        margin: 17px 0;
      }
      input {
        display: block;
        width: 100%;
        margin-top: 7px;
        border: 1px solid #d9e5e2;
        border-radius: 10px;
        padding: 13px;
        outline: 0;
      }
      input:focus {
        border-color: #16b979;
      }
      button {
        width: 100%;
        border: 0;
        border-radius: 10px;
        padding: 14px;
        background: #0a493d;
        color: #fff;
        font-weight: 750;
        margin-top: 12px;
      }
      .alert {
        padding: 10px;
        border-radius: 8px;
        background: #fff0f0;
        color: #a02d2d;
        font-size: 13px;
      }
    `,
  ],
})
export class RegisterComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  loading = signal(false);
  error = signal('');
  form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(10)]],
  });
  submit() {
    if (this.form.invalid) return;
    this.loading.set(true);
    let v = this.form.getRawValue();
    this.auth
      .register(v.name, v.email, v.password)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl('/tableau-de-bord'),
        error: (e) => this.error.set(e.error?.detail ?? 'Inscription impossible.'),
      });
  }
}
