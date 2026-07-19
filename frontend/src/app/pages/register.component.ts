import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { ConfirmationService } from '../core/confirmation.service';
import { NotificationService } from '../core/notification.service';
import { BankOption } from '../core/models';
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
        ><label
          >Banque courtier et conservateur
          <select formControlName="bankId">
            <option value="" disabled>Sélectionnez votre banque</option>
            @for (bank of banks(); track bank.id) {
              <option [value]="bank.id">{{ bank.name }}</option>
            }
          </select>
          <small>Cette banque traitera vos dépôts, retraits et la conservation de votre compte.</small>
        </label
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
      input,
      select {
        display: block;
        width: 100%;
        margin-top: 7px;
        border: 1px solid #d9e5e2;
        border-radius: 10px;
        padding: 13px;
        outline: 0;
      }
      input:focus,
      select:focus {
        border-color: #16b979;
      }
      label small {
        display: block;
        margin-top: 6px;
        color: #6b7b78;
        font-weight: 500;
        line-height: 1.4;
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
export class RegisterComponent implements OnInit {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private confirmation = inject(ConfirmationService);
  private notifications = inject(NotificationService);
  loading = signal(false);
  banks = signal<BankOption[]>([]);
  readonly actionsInscription: readonly ActionTechnique[] = [
    {
      action: 'Créer mon compte',
      description: 'Crée un profil investisseur et son portefeuille de liquidités.',
      traitement:
        'Le serveur vérifie la banque active, hache le mot de passe avec Argon2id et crée séparément le profil, le compte client et son rattachement de conservation.',
      resultat: 'La session est ouverte avec un compte espèces client initialement vide.',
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
    bankId: ['', [Validators.required]],
  });
  ngOnInit(): void {
    this.auth.banks().subscribe({
      next: (banks) => this.banks.set(banks),
      error: (erreur) =>
        this.notifications.erreur(
          'Banques indisponibles',
          erreur,
          'La liste des banques actives n’a pas pu être chargée.',
        ),
    });
  }
  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.notifications.erreur(
        'Inscription non lancée',
        null,
        'Complétez le nom, une adresse e-mail valide, le mot de passe et choisissez une banque.',
      );
      return;
    }
    const valeurs = this.form.getRawValue();
    const banque = this.banks().find((item) => item.id === valeurs.bankId);
    const confirmee = await this.confirmation.demander({
      titre: `Créer le compte de ${valeurs.name} ?`,
      message: `Le profil investisseur utilisera l’adresse ${valeurs.email} et sera rattaché à ${banque?.name ?? 'la banque sélectionnée'}.`,
      consequence:
        'Oracle créera un compte espèces client séparé du compte propriétaire de la banque ; le mot de passe sera uniquement conservé sous forme hachée.',
      libelleValidation: 'Créer mon compte',
    });
    if (!confirmee) return;

    this.loading.set(true);
    this.auth
      .register(valeurs.name, valeurs.email, valeurs.password, valeurs.bankId)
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
