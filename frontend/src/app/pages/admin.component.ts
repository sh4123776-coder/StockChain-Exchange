import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ApiService } from '../core/api.service';
import { ConfirmationService } from '../core/confirmation.service';
import { NotificationService } from '../core/notification.service';
import { Participant } from '../core/models';
import {
  EncartPedagogiqueComponent,
  EtapePedagogique,
} from '../shared/encart-pedagogique.component';
import { ActionTechnique, GuideActionsComponent } from '../shared/guide-actions.component';
@Component({
  standalone: true,
  imports: [ReactiveFormsModule, EncartPedagogiqueComponent, GuideActionsComponent],
  template: `<div class="page">
    <header>
      <div>
        <p class="eyebrow">GOUVERNANCE</p>
        <h1>Administration</h1>
        <p>Participants, comptes propriétaires, règlement bancaire et santé de l'ancrage.</p>
      </div>
      <button (click)="showForm.set(!showForm())">
        <i class="bi bi-building-add"></i> Nouvelle organisation
      </button>
    </header>
    <app-encart-pedagogique
      titre="Pourquoi la preuve passe-t-elle par une file Oracle ?"
      resume="La transaction financière ne dépend pas de la disponibilité immédiate de Fabric : l’événement est durablement conservé puis rejoué."
      [etapes]="etapesGouvernance"
      precision="La politique Fabric exige deux approbations sur trois : un pair indisponible ne bloque pas le réseau."
      ton="vert"
    />
    <app-guide-actions [actions]="actionsAdministration" />
    <section class="stats">
      <article>
        <small>Participants actifs</small><strong>{{ activeCount() }}</strong>
      </article>
      <article>
        <small>Banques</small><strong>{{ count('BANK') }}</strong>
      </article>
      <article>
        <small>Sociétés</small><strong>{{ count('COMPANY') }}</strong>
      </article>
      <article>
        <small>Preuves à traiter</small><strong>{{ pendingCount() }}</strong>
      </article>
    </section>
    @if (showForm()) {
      <section class="form-card">
        <h2>Créer une organisation</h2>
        <form [formGroup]="form" (ngSubmit)="create()">
          <select formControlName="type" aria-label="Type d'organisation">
            <option value="BANK">Banque</option>
            <option value="COMPANY">Société</option></select
          ><input
            formControlName="name"
            placeholder="Raison sociale"
            aria-label="Raison sociale"
          /><input
            formControlName="registrationCode"
            placeholder="Matricule"
            aria-label="Matricule"
          /><input
            type="email"
            formControlName="email"
            placeholder="Responsable e-mail"
            aria-label="Adresse e-mail du responsable"
          /><input
            type="password"
            formControlName="temporaryPassword"
            placeholder="Mot de passe temporaire"
            aria-label="Mot de passe temporaire"
          /><button>Créer</button>
        </form>
      </section>
    }
    <section class="panel">
      <div class="panel-head">
        <h2>Participants du réseau</h2>
        <span>{{ participants().length }} comptes</span>
      </div>
      <div class="thead">
        <span>Participant</span><span>Rôle</span><span>Statut</span><span>Identifiant</span
        ><span>Actions</span>
      </div>
      @for (p of participants(); track p.id) {
        <div class="row">
          <span
            ><b>{{ p.displayName }}</b
            ><small>{{ p.registrationCode || 'Compte individuel' }}</small></span
          ><span class="role">{{ roleLabel(p.type) }}</span
          ><span class="status">{{ participantStatusLabel(p.status) }}</span
          ><code>{{ p.id.slice(0, 8) }}…</code
          ><span class="fund"
            >@if (p.type === 'BANK' || p.type === 'COMPANY') {
              <input #amount type="number" value="10000" [attr.aria-label]="'Montant propriétaire pour ' + p.displayName" />
              <button (click)="fund(p, amount.valueAsNumber)">Compte propre</button>
            }
            @if (p.type === 'BANK') {
              <input #settlementAmount type="number" value="25000" [attr.aria-label]="'Montant de règlement pour ' + p.displayName" />
              <button class="settlement" (click)="fundSettlement(p, settlementAmount.valueAsNumber)">Règlement</button>
            }
            <button class="status-action" (click)="toggleStatus(p)">
              {{ p.status === 'ACTIVE' ? 'Suspendre' : 'Activer' }}
            </button></span
          >
        </div>
      }
    </section>
    <section class="panel outbox">
      <div class="panel-head">
        <h2>Ancrages blockchain</h2>
        <span>File transactionnelle Oracle</span>
      </div>
      @for (e of outbox(); track e.id) {
        <div class="outbox-row">
          <span class="pulse" [class.ok]="e.status === 'CONFIRMED'"></span>
          <div>
            <strong>Transaction {{ e.tradeId.slice(0, 8) }}</strong
            ><small>{{ ledgerStatusLabel(e.status) }} · {{ e.attempts }} tentative(s)</small>
          </div>
          <code>{{ e.payloadHash.slice(0, 18) }}…</code>
          @if (e.status === 'RETRYING' || e.status === 'DEAD_LETTER') {
            <button class="retry" (click)="retry(e.id)">Réessayer</button>
          }
        </div>
      } @empty {
        <div class="empty">Aucun événement d'ancrage.</div>
      }
    </section>
  </div>`,
  styles: [
    `
      :host {
        display: block;
      }
      .page {
        padding: 42px clamp(25px, 4vw, 64px);
      }
      header {
        display: flex;
        justify-content: space-between;
        align-items: end;
      }
      .eyebrow {
        font-size: 10px;
        letter-spacing: 1.8px;
        color: #119a68;
        font-weight: 800;
        margin: 0;
      }
      h1 {
        font-size: 34px;
        letter-spacing: -1.2px;
        margin: 5px 0;
      }
      header p:last-child {
        color: #71817e;
        margin: 0;
      }
      button {
        border: 0;
        border-radius: 9px;
        background: #0b493e;
        color: #fff;
        padding: 11px 14px;
        font-weight: 700;
      }
      .stats {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 15px;
        margin: 30px 0 20px;
      }
      .stats article,
      .panel,
      .form-card {
        background: white;
        border: 1px solid #e0e9e7;
        border-radius: 14px;
      }
      .stats article {
        padding: 20px;
      }
      .stats small,
      .stats strong {
        display: block;
      }
      .stats small {
        color: #7c8b88;
        font-size: 11px;
      }
      .stats strong {
        font-size: 25px;
        margin-top: 6px;
      }
      .form-card {
        padding: 22px;
        margin-bottom: 20px;
      }
      .form-card h2 {
        font-size: 18px;
      }
      .form-card form {
        display: flex;
        gap: 9px;
        flex-wrap: wrap;
      }
      .form-card input,
      .form-card select {
        border: 1px solid #d9e4e1;
        border-radius: 8px;
        padding: 10px;
      }
      .panel {
        overflow: hidden;
        margin-top: 18px;
      }
      .panel-head {
        padding: 18px 21px;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .panel-head h2 {
        font-size: 17px;
        margin: 0;
      }
      .panel-head span {
        font-size: 10px;
        color: #85928f;
      }
      .thead,
      .row {
        display: grid;
        grid-template-columns: 1.5fr 0.7fr 0.7fr 1fr 1.2fr;
        gap: 12px;
        align-items: center;
        padding: 12px 21px;
      }
      .thead {
        background: #f7faf9;
        font-size: 9px;
        text-transform: uppercase;
        color: #82908e;
        font-weight: 800;
      }
      .row {
        border-top: 1px solid #edf1f0;
        font-size: 11px;
      }
      .row b,
      .row small {
        display: block;
      }
      .row small {
        color: #8b9895;
        margin-top: 3px;
      }
      .role,
      .status {
        font-size: 9px;
        font-weight: 800;
      }
      .status {
        color: #13855a;
      }
      .fund {
        display: flex;
        gap: 5px;
      }
      .fund input {
        width: 75px;
        border: 1px solid #dbe5e2;
        border-radius: 7px;
        padding: 7px;
      }
      .fund button {
        padding: 7px;
        font-size: 10px;
      }
      .outbox-row {
        display: grid;
        grid-template-columns: 12px 1fr auto auto;
        gap: 12px;
        align-items: center;
        padding: 12px 21px;
        border-top: 1px solid #edf1f0;
      }
      .outbox-row strong,
      .outbox-row small {
        display: block;
      }
      .outbox-row strong {
        font-size: 12px;
      }
      .outbox-row small {
        font-size: 9px;
        color: #899693;
        margin-top: 3px;
      }
      .pulse {
        width: 9px;
        height: 9px;
        border-radius: 50%;
        background: #e6a237;
      }
      .pulse.ok {
        background: #1cb879;
      }
      .outbox-row code {
        font-size: 10px;
        color: #70807d;
      }
      .status-action,
      .retry {
        background: #edf4f2;
        color: #315e54;
        white-space: nowrap;
      }
      .retry {
        padding: 7px 9px;
        font-size: 10px;
      }
      .empty {
        padding: 35px;
        text-align: center;
        color: #82918e;
      }
      @media (max-width: 950px) {
        .stats {
          grid-template-columns: 1fr 1fr;
        }
        .thead {
          display: none;
        }
        .row {
          grid-template-columns: 1fr 1fr;
        }
        .row code {
          display: none;
        }
      }
      @media (max-width: 700px) {
        .page {
          padding: 24px 16px 36px;
          overflow: hidden;
        }
        header {
          align-items: stretch;
          flex-direction: column;
          gap: 18px;
        }
        header button {
          width: 100%;
        }
        h1 {
          font-size: 30px;
        }
        .form-card form {
          display: grid;
          grid-template-columns: 1fr;
        }
        .form-card input,
        .form-card select,
        .form-card button {
          min-width: 0;
          width: 100%;
        }
        .panel-head {
          align-items: flex-start;
          gap: 8px;
        }
        .row {
          grid-template-columns: 1fr auto;
          gap: 10px 12px;
          padding: 16px;
        }
        .row > span:first-child,
        .fund {
          grid-column: 1 / -1;
        }
        .fund {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto auto;
        }
        .fund input {
          min-width: 0;
          width: 100%;
        }
        .outbox-row {
          grid-template-columns: 12px minmax(0, 1fr);
          padding: 14px 16px;
        }
        .outbox-row code,
        .outbox-row .retry {
          grid-column: 2;
        }
        .outbox-row code {
          max-width: 100%;
          overflow-wrap: anywhere;
        }
        .outbox-row .retry {
          justify-self: start;
        }
      }
    `,
  ],
})
export class AdminComponent implements OnInit {
  private api = inject(ApiService);
  private fb = inject(FormBuilder);
  private confirmation = inject(ConfirmationService);
  private notifications = inject(NotificationService);
  participants = signal<Participant[]>([]);
  outbox = signal<any[]>([]);
  showForm = signal(false);
  readonly actionsAdministration: readonly ActionTechnique[] = [
    {
      action: 'Nouvelle organisation / Créer',
      description: 'Ouvre le formulaire puis crée une banque ou une société avec son responsable.',
      traitement:
        'Le serveur vérifie le rôle Administrateur, crée l’organisation et hache le mot de passe temporaire du responsable.',
      resultat:
        'Le participant apparaît dans le tableau avec un compte devant changer son mot de passe.',
      icone: 'bi-building-add',
      confirmation: true,
    },
    {
      action: 'Créditer',
      description: 'Initialise séparément le compte propre ou le compte de règlement d’une organisation.',
      traitement:
        'Oracle inscrit une écriture append-only dans le journal correspondant. Le financement direct des clients est interdit.',
      resultat: 'Le compte choisi est crédité sans mélanger fonds propriétaires et fonds de règlement.',
      icone: 'bi-cash-coin',
      confirmation: true,
    },
    {
      action: 'Suspendre / Activer',
      description: 'Bloque ou rétablit immédiatement les opérations d’un participant.',
      traitement:
        'Le statut Oracle est contrôlé par Spring Security à chaque appel, indépendamment de l’interface.',
      resultat: 'Le nouveau statut apparaît dans le tableau après rechargement.',
      icone: 'bi-person-lock',
      confirmation: true,
    },
    {
      action: 'Réessayer',
      description: 'Replace une preuve Fabric en échec dans la file de traitement.',
      traitement:
        'L’événement Oracle est réarmé ; l’ouvrier asynchrone resoumet la même empreinte sans recréer la transaction financière.',
      resultat: 'Le statut de l’ancrage change et une notification confirme la remise en file.',
      icone: 'bi-arrow-repeat',
      confirmation: true,
    },
  ];
  readonly etapesGouvernance: readonly EtapePedagogique[] = [
    {
      icone: 'bi-shield-lock',
      etiquette: 'Gouvernance',
      titre: 'Les privilèges sont contrôlés',
      description:
        'Création, initialisation, suspension et relance sont réservées au rôle Administrateur et auditées.',
    },
    {
      icone: 'bi-inboxes',
      etiquette: 'Outbox fiable',
      titre: 'L’événement survit aux pannes',
      description:
        'Il est inséré dans la même transaction Oracle que l’achat avant toute soumission externe.',
    },
    {
      icone: 'bi-arrow-repeat',
      etiquette: 'Reprise',
      titre: 'Les essais sont sans doublon',
      description:
        'Une coupure place la preuve en réessai ; le contrat refuse une preuve différente pour le même achat.',
    },
  ];
  form = this.fb.nonNullable.group({
    type: ['BANK', [Validators.required]],
    name: ['', [Validators.required]],
    registrationCode: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
    temporaryPassword: ['ChangezMoi-2026!', [Validators.required, Validators.minLength(10)]],
  });
  ngOnInit(): void {
    this.load();
  }
  load(): void {
    forkJoin({ participants: this.api.participants(), outbox: this.api.outbox() }).subscribe({
      next: (resultat) => {
        this.participants.set(resultat.participants);
        this.outbox.set(resultat.outbox);
      },
      error: (erreur) =>
        this.notifications.erreur(
          'Administration indisponible',
          erreur,
          'Les participants et les ancrages n’ont pas pu être chargés.',
        ),
    });
  }
  count(type: string) {
    return this.participants().filter((p) => p.type === type).length;
  }
  activeCount() {
    return this.participants().filter((p) => p.status === 'ACTIVE').length;
  }
  pendingCount() {
    return this.outbox().filter((e) => e.status !== 'CONFIRMED').length;
  }
  roleLabel(role: string) {
    return (
      (
        { ADMIN: 'Administrateur', COMPANY: 'Société', BANK: 'Banque', CLIENT: 'Client' } as Record<
          string,
          string
        >
      )[role] ?? role
    );
  }
  participantStatusLabel(status: string) {
    return (
      ({ ACTIVE: 'Actif', SUSPENDED: 'Suspendu', PENDING: 'En attente' } as Record<string, string>)[
        status
      ] ?? status
    );
  }
  ledgerStatusLabel(status: string) {
    return (
      (
        {
          PENDING: 'En attente',
          SUBMITTING: 'Soumission',
          CONFIRMED: 'Confirmée',
          RETRYING: 'Nouvel essai',
          DEAD_LETTER: 'Action requise',
        } as Record<string, string>
      )[status] ?? status
    );
  }
  async create(): Promise<void> {
    if (this.form.invalid) {
      this.notifications.erreur(
        'Organisation non créée',
        null,
        'Complétez tous les champs avec une adresse e-mail et un mot de passe valides.',
      );
      return;
    }
    const valeurs = this.form.getRawValue();
    const confirmee = await this.confirmation.demander({
      titre: `Créer l’organisation « ${valeurs.name} » ?`,
      message: `Un compte responsable ${valeurs.email} sera créé pour cette ${valeurs.type === 'BANK' ? 'banque' : 'société'}.`,
      consequence:
        'Oracle enregistrera l’organisation et le responsable ; le mot de passe temporaire sera haché et devra être changé à la première connexion.',
      libelleValidation: 'Créer l’organisation',
    });
    if (!confirmee) return;

    this.api.createOrganization(valeurs).subscribe({
      next: (participant) => {
        this.notifications.succes(
          'Organisation créée',
          `${participant.displayName} et son compte responsable sont maintenant actifs.`,
          'La création a été contrôlée par rôle et enregistrée dans l’audit Oracle.',
        );
        this.showForm.set(false);
        this.load();
      },
      error: (erreur) =>
        this.notifications.erreur(
          'Échec de la création',
          erreur,
          'Aucune organisation ni aucun responsable n’ont été créés.',
        ),
    });
  }
  async fund(p: Participant, amount: number): Promise<void> {
    if (!amount || amount <= 0) {
      this.notifications.erreur(
        'Crédit non appliqué',
        null,
        'Le montant doit être strictement positif.',
      );
      return;
    }
    const confirmee = await this.confirmation.demander({
      titre: `Initialiser le compte propre de ${p.displayName} ?`,
      message: `${amount} TND seront ajoutés à sa liquidité propriétaire.`,
      consequence:
        'Cette liquidité sert aux achats et ventes propres de l’organisation, jamais aux dépôts des clients.',
      libelleValidation: 'Initialiser le compte',
    });
    if (!confirmee) return;

    this.api.fund(p.id, amount).subscribe({
      next: () =>
        this.notifications.succes(
          'Compte propre initialisé',
          `${p.displayName} dispose de ${amount} TND supplémentaires pour ses opérations propres.`,
          'Une écriture BOOTSTRAP_FUNDING justifie cette variation.',
        ),
      error: (erreur) =>
        this.notifications.erreur(
          'Échec du crédit',
          erreur,
          'Le solde du participant n’a pas été modifié.',
        ),
    });
  }
  async fundSettlement(p: Participant, amount: number): Promise<void> {
    if (!amount || amount <= 0) {
      this.notifications.erreur('Initialisation non appliquée', null, 'Le montant doit être strictement positif.');
      return;
    }
    const confirmee = await this.confirmation.demander({
      titre: `Initialiser le règlement de ${p.displayName} ?`,
      message: `${amount} TND alimenteront le compte utilisé pour traiter les dépôts et retraits.`,
      consequence: 'Le compte propriétaire de la banque restera strictement inchangé.',
      libelleValidation: 'Initialiser le règlement',
    });
    if (!confirmee) return;
    this.api.fundSettlement(p.id, amount).subscribe({
      next: () => this.notifications.succes(
        'Compte de règlement initialisé',
        `${amount} TND peuvent maintenant couvrir les demandes de dépôt de ${p.displayName}.`,
        'La liquidité propriétaire et les fonds clients restent séparés.',
      ),
      error: (erreur) => this.notifications.erreur(
        'Échec de l’initialisation',
        erreur,
        'Le compte de règlement n’a pas été modifié.',
      ),
    });
  }
  async toggleStatus(p: Participant): Promise<void> {
    const status = p.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    const suspension = status === 'SUSPENDED';
    const confirmee = await this.confirmation.demander({
      titre: `${suspension ? 'Suspendre' : 'Activer'} ${p.displayName} ?`,
      message: suspension
        ? 'Ce participant ne pourra plus effectuer d’opération authentifiée.'
        : 'Ce participant retrouvera immédiatement l’accès aux opérations autorisées par son rôle.',
      consequence:
        'Le statut enregistré dans Oracle sera contrôlé par Spring Security lors de chaque requête suivante.',
      libelleValidation: suspension ? 'Suspendre le compte' : 'Activer le compte',
      danger: suspension,
    });
    if (!confirmee) return;

    this.api.setParticipantStatus(p.id, status).subscribe({
      next: () => {
        this.notifications.succes(
          suspension ? 'Participant suspendu' : 'Participant activé',
          `${p.displayName} possède maintenant le statut ${this.participantStatusLabel(status).toLowerCase()}.`,
          'Le changement de statut est immédiatement pris en compte par les autorisations serveur.',
        );
        this.load();
      },
      error: (erreur) =>
        this.notifications.erreur(
          'Échec du changement de statut',
          erreur,
          `Le statut de ${p.displayName} n’a pas été modifié.`,
        ),
    });
  }
  async retry(id: string): Promise<void> {
    const evenement = this.outbox().find((element) => element.id === id);
    const confirmee = await this.confirmation.demander({
      titre: 'Relancer la publication de cette preuve ?',
      message: `La transaction ${evenement?.tradeId?.slice(0, 8) ?? ''} sera replacée dans la file Fabric.`,
      consequence:
        'La même empreinte sera resoumise. Le contrat Fabric rend la répétition identique sans doublon et refuse toute empreinte différente.',
      libelleValidation: 'Relancer la preuve',
    });
    if (!confirmee) return;

    this.api.retryOutbox(id).subscribe({
      next: () => {
        this.notifications.succes(
          'Preuve remise en file',
          'La publication Fabric sera automatiquement retentée.',
          'La transaction financière Oracle reste inchangée pendant cette reprise.',
        );
        this.load();
      },
      error: (erreur) =>
        this.notifications.erreur(
          'Échec de la relance',
          erreur,
          'L’événement est resté dans son état actuel.',
        ),
    });
  }
}
