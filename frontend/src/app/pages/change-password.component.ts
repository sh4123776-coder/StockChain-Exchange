import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { ConfirmationService } from '../core/confirmation.service';
import { NotificationService } from '../core/notification.service';
import { ActionTechnique, GuideActionsComponent } from '../shared/guide-actions.component';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, GuideActionsComponent],
  template: `<section class="password-page">
    <form [formGroup]="form" (ngSubmit)="submit()">
      <span class="mark"><i class="bi bi-key"></i></span>
      <p class="eyebrow">SÉCURITÉ DU COMPTE</p>
      <h1>Choisissez votre mot de passe</h1>
      <p class="muted">Le mot de passe temporaire doit être remplacé avant toute opération.</p>
      <app-guide-actions
        [actions]="actionsMotDePasse"
        titre="Protection du changement de mot de passe"
      />
      <label>Mot de passe actuel<input type="password" formControlName="currentPassword" /></label>
      <label>Nouveau mot de passe<input type="password" formControlName="newPassword" /></label>
      <label>Confirmation<input type="password" formControlName="confirmation" /></label>
      <small>12 caractères minimum. Utilisez une phrase de passe unique.</small>
      <button [disabled]="form.invalid || loading()">
        {{ loading() ? 'Enregistrement…' : 'Sécuriser mon compte' }}
      </button>
    </form>
  </section>`,
  styles: [
    `
      :host {
        display: block;
      }
      .password-page {
        min-height: 100vh;
        display: grid;
        place-items: center;
        padding: 30px;
        background: radial-gradient(circle at 20% 10%, #1a80673b, transparent 35%), #071f21;
      }
      form {
        width: min(460px, 100%);
        background: #fff;
        border-radius: 18px;
        padding: 38px;
        box-shadow: 0 30px 80px #0006;
      }
      .mark {
        width: 48px;
        height: 48px;
        display: grid;
        place-items: center;
        border-radius: 13px;
        background: #dff8ec;
        color: #08754e;
        font-size: 22px;
      }
      .eyebrow {
        color: #139a68;
        font-size: 10px;
        font-weight: 800;
        letter-spacing: 1.7px;
        margin: 25px 0 6px;
      }
      h1 {
        font-size: 29px;
        letter-spacing: -1px;
        margin: 0 0 8px;
      }
      .muted {
        color: #6e7e7b;
        font-size: 13px;
        margin-bottom: 26px;
      }
      label {
        display: block;
        font-size: 12px;
        font-weight: 700;
        margin: 15px 0;
      }
      input {
        display: block;
        width: 100%;
        margin-top: 7px;
        padding: 12px;
        border: 1px solid #d8e3e0;
        border-radius: 9px;
      }
      small {
        color: #778582;
      }
      button {
        width: 100%;
        border: 0;
        border-radius: 9px;
        background: #0a493d;
        color: white;
        padding: 13px;
        margin-top: 24px;
        font-weight: 750;
      }
      button:disabled {
        opacity: 0.55;
      }
    `,
  ],
})
export class ChangePasswordComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly confirmation = inject(ConfirmationService);
  private readonly notifications = inject(NotificationService);
  readonly loading = signal(false);
  readonly actionsMotDePasse: readonly ActionTechnique[] = [
    {
      action: 'Sécuriser mon compte',
      description: 'Remplace le mot de passe temporaire par une phrase de passe personnelle.',
      traitement:
        'Le serveur vérifie l’ancien mot de passe, hache le nouveau avec Argon2id et renouvelle la session après validation.',
      resultat:
        'Une notification persistante confirme le changement avant l’ouverture du tableau de bord.',
      icone: 'bi-key',
      confirmation: true,
    },
  ];
  readonly form = this.fb.nonNullable.group({
    currentPassword: ['', Validators.required],
    newPassword: ['', [Validators.required, Validators.minLength(12)]],
    confirmation: ['', Validators.required],
  });
  async submit(): Promise<void> {
    const value = this.form.getRawValue();
    if (this.form.invalid) {
      this.notifications.erreur(
        'Mot de passe non modifié',
        null,
        'Complétez les trois champs avec un nouveau mot de passe d’au moins 12 caractères.',
      );
      return;
    }
    if (value.newPassword !== value.confirmation) {
      this.notifications.erreur(
        'Confirmation différente',
        null,
        'La confirmation ne correspond pas au nouveau mot de passe.',
      );
      return;
    }
    const confirmee = await this.confirmation.demander({
      titre: 'Remplacer le mot de passe ?',
      message: 'Le mot de passe temporaire sera définitivement remplacé.',
      consequence:
        'Le serveur vérifiera le secret actuel, enregistrera uniquement le nouveau hachage Argon2id et renouvellera les jetons de session.',
      libelleValidation: 'Changer le mot de passe',
    });
    if (!confirmee) return;

    this.loading.set(true);
    this.auth
      .changePassword(value.currentPassword, value.newPassword)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: () => {
          this.notifications.succes(
            'Mot de passe modifié',
            'Le nouveau mot de passe protège maintenant votre compte.',
            'Le nouveau hachage Argon2id est enregistré et les jetons de session ont été renouvelés.',
          );
          this.router.navigateByUrl('/tableau-de-bord');
        },
        error: (erreur) =>
          this.notifications.erreur(
            'Échec du changement de mot de passe',
            erreur,
            'Le mot de passe actuel reste inchangé.',
          ),
      });
  }
}
