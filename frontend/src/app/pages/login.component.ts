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
  template: `<section class="auth-page">
    <div class="auth-visual">
      <div class="visual-content">
        <span class="chain"><i class="bi bi-link-45deg"></i></span>
        <p>PLATEFORME DISTRIBUÉE · BLOCKCHAIN · DLT</p>
        <h1>La confiance,<br />inscrite dans chaque<br /><em>transaction.</em></h1>
        <div class="proof">
          <i class="bi bi-shield-check"></i
          ><span
            ><strong>Preuve blockchain</strong
            ><small>Intégrité vérifiable de bout en bout</small></span
          >
        </div>
      </div>
    </div>
    <div class="auth-panel">
      <form [formGroup]="form" (ngSubmit)="submit()">
        <div class="mobile-brand">StockChain <span>Exchange</span></div>
        <p class="eyebrow">BIENVENUE</p>
        <h2>Connectez-vous</h2>
        <p class="muted">Accédez à votre espace de négociation sécurisé.</p>
        <app-guide-actions [actions]="actionsConnexion" titre="Fonctionnement de la connexion" />
        <label
          >Adresse e-mail<input
            type="email"
            formControlName="email"
            placeholder="vous@exemple.tn" /></label
        ><label
          >Mot de passe<input
            type="password"
            formControlName="password"
            placeholder="••••••••••" /></label
        ><button type="submit" [disabled]="form.invalid || loading()">
          {{ loading() ? 'Connexion…' : 'Se connecter' }} <i class="bi bi-arrow-right"></i>
        </button>
        <p class="switch">
          Nouveau sur StockChain ? <a routerLink="/inscription">Créer un compte investisseur</a>
        </p>
        <div class="access-hint">
          <strong>Accès administrateur</strong
          ><code>admin@stockchain.tn · mot de passe défini dans .env</code>
        </div>
      </form>
    </div>
  </section>`,
  styles: [
    `
      :host {
        display: block;
      }
      .auth-page {
        min-height: 100vh;
        display: grid;
        grid-template-columns: 1.05fr 0.95fr;
        background: #fff;
      }
      .auth-visual {
        position: relative;
        overflow: hidden;
        padding: 70px;
        background:
          radial-gradient(circle at 80% 20%, #1f826b55, transparent 28%),
          linear-gradient(145deg, #061b1d, #0b3435 70%, #0e4a3f);
      }
      .auth-visual:after {
        content: '';
        position: absolute;
        inset: auto -120px -200px auto;
        width: 600px;
        height: 600px;
        border: 1px solid #70deb32a;
        border-radius: 50%;
        box-shadow:
          0 0 0 80px #70deb30c,
          0 0 0 160px #70deb309;
      }
      .visual-content {
        position: relative;
        z-index: 1;
        color: #fff;
        max-width: 620px;
        margin-top: 10vh;
      }
      .chain {
        display: grid;
        place-items: center;
        width: 58px;
        height: 58px;
        border-radius: 16px;
        background: #48db9e;
        color: #05352a;
        font-size: 36px;
        margin-bottom: 45px;
      }
      .visual-content > p {
        font-size: 11px;
        letter-spacing: 2.5px;
        color: #78cbb0;
        font-weight: 700;
      }
      .visual-content h1 {
        font-size: clamp(44px, 5vw, 72px);
        letter-spacing: -3px;
        line-height: 1.03;
        margin: 22px 0 55px;
        font-weight: 750;
      }
      .visual-content em {
        font-style: normal;
        color: #55dfa5;
      }
      .proof {
        display: flex;
        align-items: center;
        gap: 15px;
        border: 1px solid #ffffff1f;
        background: #ffffff0c;
        border-radius: 14px;
        padding: 16px 18px;
        max-width: 360px;
      }
      .proof i {
        font-size: 27px;
        color: #5ee0a9;
      }
      .proof strong,
      .proof small {
        display: block;
      }
      .proof small {
        font-size: 12px;
        color: #90aaa7;
        margin-top: 3px;
      }
      .auth-panel {
        display: grid;
        place-items: center;
        padding: 48px;
      }
      .auth-panel form {
        width: min(430px, 100%);
      }
      .mobile-brand {
        font-size: 19px;
        font-weight: 800;
        margin-bottom: 55px;
      }
      .mobile-brand span {
        color: #19b979;
      }
      .eyebrow {
        font-size: 11px;
        letter-spacing: 2px;
        color: #12a96c;
        font-weight: 800;
      }
      .auth-panel h2 {
        font-size: 38px;
        letter-spacing: -1.5px;
        margin: 9px 0;
      }
      .muted {
        color: #6b7b79;
        margin: 0 0 32px;
      }
      label {
        display: block;
        font-size: 13px;
        font-weight: 700;
        margin: 18px 0;
      }
      input {
        display: block;
        width: 100%;
        margin-top: 8px;
        border: 1px solid #dce5e3;
        border-radius: 10px;
        padding: 13px 14px;
        outline: 0;
      }
      input:focus {
        border-color: #18bc79;
        box-shadow: 0 0 0 3px #18bc7915;
      }
      button {
        width: 100%;
        border: 0;
        border-radius: 10px;
        background: #0a493d;
        color: #fff;
        padding: 14px 18px;
        font-weight: 750;
        display: flex;
        justify-content: center;
        gap: 12px;
        margin-top: 26px;
      }
      button:disabled {
        opacity: 0.55;
      }
      .switch {
        text-align: center;
        color: #73817f;
        font-size: 13px;
        margin-top: 24px;
      }
      .switch a {
        color: #087c52;
        font-weight: 700;
      }
      .access-hint {
        margin-top: 36px;
        padding: 13px 15px;
        background: #f4f8f7;
        border-radius: 9px;
        color: #52625f;
        font-size: 12px;
      }
      .access-hint strong,
      .access-hint code {
        display: block;
      }
      .access-hint code {
        margin-top: 5px;
      }
      @media (max-width: 850px) {
        .auth-page {
          grid-template-columns: 1fr;
        }
        .auth-visual {
          display: none;
        }
        .auth-panel {
          padding: 28px;
        }
      }
    `,
  ],
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly confirmation = inject(ConfirmationService);
  private readonly notifications = inject(NotificationService);
  readonly loading = signal(false);
  readonly actionsConnexion: readonly ActionTechnique[] = [
    {
      action: 'Se connecter',
      description: 'Ouvre une session avec l’adresse e-mail et le mot de passe saisis.',
      traitement:
        'Le serveur vérifie le hachage Argon2id, le statut du compte, puis émet un JWT RS256 en mémoire et un jeton de renouvellement HttpOnly.',
      resultat:
        'Une confirmation précède l’appel et un résultat persistant indique le succès ou l’échec.',
      icone: 'bi-box-arrow-in-right',
      confirmation: true,
    },
    {
      action: 'Créer un compte investisseur',
      description: 'Ouvre le formulaire d’inscription client.',
      traitement: 'Le routeur Angular change de page sans envoyer de donnée au serveur.',
      resultat: 'Le formulaire d’inscription s’affiche.',
      icone: 'bi-person-plus',
    },
  ];
  readonly form = this.fb.nonNullable.group({
    email: ['admin@stockchain.tn', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });
  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.notifications.erreur(
        'Connexion non lancée',
        null,
        'Saisissez une adresse e-mail valide et votre mot de passe.',
      );
      return;
    }
    const valeurs = this.form.getRawValue();
    const confirmee = await this.confirmation.demander({
      titre: 'Ouvrir cette session ?',
      message: `StockChain va authentifier le compte ${valeurs.email}.`,
      consequence:
        'Le mot de passe sera vérifié côté serveur. Le jeton d’accès restera uniquement en mémoire et le renouvellement utilisera un cookie HttpOnly.',
      libelleValidation: 'Se connecter',
    });
    if (!confirmee) return;

    this.loading.set(true);
    this.auth
      .login(valeurs.email, valeurs.password)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (response) => {
          this.notifications.succes(
            'Connexion réussie',
            `Session ouverte pour ${response.user.displayName}.`,
            'Le JWT signé est conservé en mémoire ; le jeton de renouvellement reste inaccessible au JavaScript du navigateur.',
          );
          this.router.navigateByUrl(
            response.user.passwordChangeRequired ? '/mot-de-passe' : '/tableau-de-bord',
          );
        },
        error: (erreur) =>
          this.notifications.erreur(
            'Échec de la connexion',
            erreur,
            'Les identifiants n’ont pas été acceptés. Aucune session n’a été ouverte.',
          ),
      });
  }
}
