import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ApiService } from '../core/api.service';
import { Participant } from '../core/models';
import {
  EncartPedagogiqueComponent,
  EtapePedagogique,
} from '../shared/encart-pedagogique.component';
@Component({
  standalone: true,
  imports: [ReactiveFormsModule, EncartPedagogiqueComponent],
  template: `<div class="page">
    <header>
      <div>
        <p class="eyebrow">GOUVERNANCE</p>
        <h1>Administration</h1>
        <p>Participants, financement de démonstration et santé de l'ancrage.</p>
      </div>
      <button (click)="showForm.set(!showForm())">
        <i class="bi bi-building-add"></i> Nouvelle organisation
      </button>
    </header>
    @if (message()) {
      <div class="notice">{{ message() }}</div>
    }
    <app-encart-pedagogique
      titre="Pourquoi la preuve passe-t-elle par une file Oracle ?"
      resume="La transaction financière ne dépend pas de la disponibilité immédiate de Fabric : l’événement est durablement conservé puis rejoué."
      [etapes]="etapesGouvernance"
      precision="La politique Fabric exige deux approbations sur trois : un pair peut être arrêté sans bloquer la démonstration."
      ton="vert"
    />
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
            ><input
              #amount
              type="number"
              value="10000"
              [attr.aria-label]="'Montant à créditer pour ' + p.displayName"
            /><button (click)="fund(p, amount.valueAsNumber)">Créditer</button
            ><button class="status-action" (click)="toggleStatus(p)">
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
      .notice {
        margin-top: 20px;
        padding: 12px;
        background: #def7eb;
        color: #096845;
        border-radius: 9px;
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
  participants = signal<Participant[]>([]);
  outbox = signal<any[]>([]);
  showForm = signal(false);
  message = signal('');
  readonly etapesGouvernance: readonly EtapePedagogique[] = [
    {
      icone: 'bi-shield-lock',
      etiquette: 'Gouvernance',
      titre: 'Les privilèges sont contrôlés',
      description:
        'Création, financement, suspension et relance sont réservés au rôle Administrateur et audités.',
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
  ngOnInit() {
    this.load();
  }
  load() {
    forkJoin({ participants: this.api.participants(), outbox: this.api.outbox() }).subscribe(
      (r) => {
        this.participants.set(r.participants);
        this.outbox.set(r.outbox);
      },
    );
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
  create() {
    if (this.form.invalid) return;
    this.api.createOrganization(this.form.getRawValue()).subscribe(() => {
      this.message.set('Organisation et responsable créés.');
      this.showForm.set(false);
      this.load();
    });
  }
  fund(p: Participant, amount: number) {
    if (!amount || amount <= 0) return;
    this.api
      .fund(p.id, amount)
      .subscribe(() => this.message.set(`${p.displayName} crédité de ${amount} TND.`));
  }
  toggleStatus(p: Participant) {
    const status = p.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    this.api.setParticipantStatus(p.id, status).subscribe(() => {
      this.message.set(
        `${p.displayName} : statut ${this.participantStatusLabel(status).toLowerCase()}.`,
      );
      this.load();
    });
  }
  retry(id: string) {
    this.api.retryOutbox(id).subscribe(() => {
      this.message.set('La preuve a été replacée dans la file de publication.');
      this.load();
    });
  }
}
