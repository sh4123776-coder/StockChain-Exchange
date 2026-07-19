import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { ConfirmationService } from '../core/confirmation.service';
import { NotificationService } from '../core/notification.service';
import { ActionTechnique, GuideActionsComponent } from '../shared/guide-actions.component';
@Component({
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, GuideActionsComponent],
  template: `<section class="register">
    <div class="card">
      <a routerLink="/connexion" class="back"><i class="bi bi-arrow-left"></i> Connexion</a>
      <div class="mark"><i class="bi bi-person-plus"></i></div>
      <p class="eyebrow">ESPACE INVESTISSEUR</p>
      <h1>Créez votre portefeuille</h1>
      <p class="muted">Votre compte sera prêt pour explorer les offres disponibles.</p>
      <app-guide-actions [actions]="actionsInscription" titre="Fonctionnement de l’inscription" />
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
    `,
  ],
})
export class RegisterComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private confirmation = inject(ConfirmationService);
  private notifications = inject(NotificationService);
  loading = signal(false);
  readonly actionsInscription: readonly ActionTechnique[] = [
    {
      action: 'Créer mon compte',
      description: 'Crée un profil investisseur et son portefeuille de liquidités.',
      traitement:
        'Le serveur valide les champs, refuse les e-mails déjà utilisés, hache le mot de passe avec Argon2id et crée le participant dans Oracle.',
      resultat: 'La session est ouverte et une notification persistante confirme la création.',
      icone: 'bi-person-check',
      confirmation: true,
    },
    {
      action: 'Connexion',
      description: 'Retourne à la page d’authentification sans créer de compte.',
      traitement: 'Le routeur Angular change de page ; aucune requête d’inscription n’est envoyée.',
      resultat: 'La page de connexion s’affiche.',
      icone: 'bi-arrow-left',
    },
  ];
  form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(10)]],
  });
  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.notifications.erreur(
        'Inscription non lancée',
        null,
        'Complétez le nom, une adresse e-mail valide et un mot de passe d’au moins 10 caractères.',
      );
      return;
    }
    const valeurs = this.form.getRawValue();
    const confirmee = await this.confirmation.demander({
      titre: `Créer le compte de ${valeurs.name} ?`,
      message: `Le profil investisseur utilisera l’adresse ${valeurs.email}.`,
      consequence:
        'Oracle créera le participant, son compte de liquidités et son accès sécurisé ; le mot de passe sera uniquement conservé sous forme hachée.',
      libelleValidation: 'Créer mon compte',
    });
    if (!confirmee) return;

    this.loading.set(true);
    this.auth
      .register(valeurs.name, valeurs.email, valeurs.password)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (reponse) => {
          this.notifications.succes(
            'Compte investisseur créé',
            `Bienvenue ${reponse.user.displayName}, votre portefeuille est prêt.`,
            'Le mot de passe a été haché et une session sécurisée a été ouverte.',
          );
          this.router.navigateByUrl('/tableau-de-bord');
        },
        error: (erreur) =>
          this.notifications.erreur(
            'Échec de l’inscription',
            erreur,
            'Le compte et le portefeuille n’ont pas été créés.',
          ),
      });
  }
}
