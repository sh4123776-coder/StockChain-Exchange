import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { ConfirmationService } from '../core/confirmation.service';
import { Instrument, Offer } from '../core/models';
import { NotificationService } from '../core/notification.service';
import {
  EncartPedagogiqueComponent,
  EtapePedagogique,
} from '../shared/encart-pedagogique.component';
import { ActionTechnique, GuideActionsComponent } from '../shared/guide-actions.component';
@Component({
  standalone: true,
  imports: [CurrencyPipe, ReactiveFormsModule, EncartPedagogiqueComponent, GuideActionsComponent],
  template: `<div class="page">
    <header>
      <div>
        <p class="eyebrow">PLACE DE MARCHÉ</p>
        <h1>Offres disponibles</h1>
        <p>Achetez et publiez des actions à prix fixe, sans découvert.</p>
      </div>
      @if (auth.user()?.role !== 'ADMIN') {
        <button (click)="showOffer.set(!showOffer())">
          <i class="bi bi-plus-lg"></i> Publier une offre
        </button>
      }
    </header>
    <app-encart-pedagogique
      titre="Comment StockChain empêche-t-il la survente et le double débit ?"
      resume="Chaque achat est revérifié sous verrou, même si plusieurs utilisateurs cliquent au même moment."
      [etapes]="etapesAchatSecurise"
      precision="La clé d’idempotence rend une répétition réseau inoffensive : la même demande renvoie la transaction initiale."
      ton="ambre"
    />
    <app-guide-actions [actions]="actionsMarche()" />
    @if (auth.user()?.role === 'COMPANY') {
      <section class="issuer">
        <div>
          <p class="eyebrow">ESPACE ÉMETTEUR</p>
          <h2>Créer un instrument</h2>
        </div>
        <form [formGroup]="instrumentForm" (ngSubmit)="createInstrument()">
          <input
            formControlName="symbol"
            placeholder="Symbole"
            aria-label="Symbole de l'instrument"
          /><input
            formControlName="name"
            placeholder="Nom de l'action"
            aria-label="Nom de l'action"
          /><input
            type="number"
            formControlName="initialSupply"
            placeholder="Quantité"
            aria-label="Quantité initiale"
          /><input
            type="number"
            step=".001"
            formControlName="referencePrice"
            placeholder="Prix"
            aria-label="Prix de référence"
          /><button>Émettre</button>
        </form>
      </section>
      <section class="instrument-management">
        <div>
          <p class="eyebrow">GESTION DES INSTRUMENTS</p>
          <h2>Prix de référence et stock d’actions</h2>
          <p class="instrument-help">
            <i class="bi bi-info-circle"></i>
            Le stock libre appartient à la société. Une offre ouverte est une réservation distincte
            : pour modifier sa quantité, annulez-la puis publiez une nouvelle offre.
          </p>
        </div>
        <div class="instrument-list">
          @for (i of ownInstruments(); track i.id) {
            <article class="instrument-row">
              <div class="instrument-summary">
                <strong>{{ i.symbol }} · {{ i.name }}</strong>
                <div class="stock-metrics">
                  <span
                    ><b>{{ i.issuedSupply }}</b
                    ><small>Total émis</small></span
                  >
                  <span
                    ><b>{{ soldSupply(i) }}</b
                    ><small>Déjà vendu</small></span
                  >
                  <span
                    ><b>{{ i.reservedPrimarySupply }}</b
                    ><small>Dans les offres</small></span
                  >
                  <span class="free"
                    ><b>{{ freeSupply(i) }}</b
                    ><small>Libre à proposer</small></span
                  >
                </div>
              </div>
              <div class="management-actions">
                <label>
                  <span>Variation du stock</span>
                  <input #delta type="number" value="100" aria-label="Variation de la quantité" />
                </label>
                <button (click)="adjustSupply(i.id, delta.valueAsNumber)">
                  Appliquer la variation
                </button>
                <label>
                  <span>Prix de référence</span>
                  <input
                    #price
                    type="number"
                    min="0.001"
                    step="0.001"
                    [value]="i.referencePrice"
                    aria-label="Nouveau prix de référence"
                  />
                </label>
                <button (click)="changePrice(i.id, price.valueAsNumber)">Changer le prix</button>
              </div>
            </article>
          } @empty {
            <p>Créez votre premier instrument pour pouvoir le gérer ici.</p>
          }
        </div>
      </section>
    }
    @if (showOffer()) {
      <section class="issuer">
        <div>
          <p class="eyebrow">NOUVELLE OFFRE</p>
          <h2>Réserver des actions</h2>
        </div>
        <form [formGroup]="offerForm" (ngSubmit)="createOffer()">
          <select formControlName="instrumentId" aria-label="Instrument à proposer">
            <option value="">Instrument</option>
            @for (i of instruments(); track i.id) {
              <option [value]="i.id">{{ i.symbol }} · {{ i.name }}</option>
            }</select
          ><input
            type="number"
            formControlName="quantity"
            placeholder="Quantité"
            aria-label="Quantité proposée"
          /><input
            type="number"
            step=".001"
            formControlName="unitPrice"
            placeholder="Prix unitaire"
            aria-label="Prix unitaire"
          /><button>Publier</button>
        </form>
      </section>
    }
    <section class="filters">
      <span>{{ offers().length }} offre(s) ouverte(s)</span
      ><button class="ghost" (click)="load(true)">
        <i class="bi bi-arrow-clockwise"></i> Actualiser
      </button>
    </section>
    <div class="cards">
      @for (o of offers(); track o.id) {
        <article>
          <div class="card-top">
            <span class="logo">{{ o.instrument.symbol.slice(0, 3) }}</span
            ><span class="tag">{{ o.primaryOffer ? 'MARCHÉ PRIMAIRE' : 'REVENTE' }}</span>
          </div>
          <h2>{{ o.instrument.name }}</h2>
          <p>{{ o.instrument.symbol }} · Vendeur {{ o.sellerName }}</p>
          <div class="quote">
            <div>
              <small>Prix unitaire</small
              ><strong>{{
                o.unitPrice | currency: o.instrument.currency : 'symbol' : '1.3-3' : 'fr'
              }}</strong>
            </div>
            <div>
              <small>Disponible</small><strong>{{ o.remainingQuantity }}</strong>
            </div>
          </div>
          @if (
            o.sellerId !== auth.user()?.participantId &&
            (auth.user()?.role === 'BANK' || auth.user()?.role === 'CLIENT')
          ) {
            <div class="buy">
              <input
                #qty
                type="number"
                min="1"
                [max]="o.remainingQuantity"
                value="1"
                [attr.aria-label]="'Quantité à acheter pour ' + o.instrument.symbol"
              /><button (click)="buy(o, qty.valueAsNumber)">Acheter</button>
            </div>
          } @else if (o.sellerId === auth.user()?.participantId) {
            <button class="cancel" (click)="cancel(o.id)">Annuler l'offre</button>
          }
        </article>
      } @empty {
        <div class="empty">
          <i class="bi bi-bar-chart"></i>
          <h2>Le marché attend sa première offre</h2>
          <p>Les sociétés et détenteurs peuvent publier des actions disponibles.</p>
        </div>
      }
    </div>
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
      h1 {
        font-size: 34px;
        letter-spacing: -1.2px;
        margin: 5px 0;
      }
      header p:last-child {
        color: #71817e;
        margin: 0;
      }
      .eyebrow {
        font-size: 10px;
        letter-spacing: 1.8px;
        font-weight: 800;
        color: #109b67;
        margin: 0;
      }
      button {
        border: 0;
        border-radius: 9px;
        background: #0b4a3e;
        color: #fff;
        padding: 12px 16px;
        font-weight: 700;
      }
      button.ghost {
        background: #edf4f2;
        color: #3b5e56;
        padding: 8px 12px;
      }
      .issuer {
        margin-top: 25px;
        padding: 22px;
        background: #0b3132;
        color: white;
        border-radius: 15px;
        display: flex;
        gap: 30px;
        justify-content: space-between;
        align-items: center;
      }
      .issuer h2 {
        font-size: 18px;
        margin: 5px 0;
      }
      .issuer form {
        display: flex;
        gap: 9px;
        flex-wrap: wrap;
      }
      .issuer input,
      .issuer select {
        border: 1px solid #ffffff25;
        background: #ffffff12;
        color: white;
        border-radius: 8px;
        padding: 10px;
        min-width: 120px;
      }
      .issuer select option {
        color: #111;
      }
      .issuer button {
        background: #45d99d;
        color: #073326;
      }
      .instrument-management {
        margin-top: 16px;
        padding: 22px;
        background: #fff;
        border: 1px solid #dfe9e6;
        border-radius: 15px;
      }
      .instrument-management h2 {
        margin: 5px 0;
        font-size: 18px;
      }
      .instrument-help {
        max-width: 760px;
        margin: 7px 0 18px;
        color: #667a76;
        font-size: 10px;
        line-height: 1.5;
      }
      .instrument-help i {
        margin-right: 4px;
        color: #18815f;
      }
      .instrument-list {
        display: grid;
        gap: 10px;
      }
      .instrument-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 18px;
        padding: 14px;
        background: #f7faf9;
        border-radius: 10px;
      }
      .instrument-summary {
        flex: 1;
        min-width: 290px;
      }
      .stock-metrics {
        display: grid;
        grid-template-columns: repeat(4, minmax(75px, 1fr));
        gap: 7px;
        margin-top: 10px;
      }
      .stock-metrics span {
        padding: 8px 10px;
        border-radius: 8px;
        background: #eef4f2;
      }
      .stock-metrics span.free {
        color: #0c7550;
        background: #def5eb;
      }
      .stock-metrics b,
      .stock-metrics small {
        display: block;
      }
      .stock-metrics b {
        font-size: 12px;
      }
      .stock-metrics small {
        margin-top: 2px;
        color: #71817e;
        font-size: 8px;
      }
      .management-actions {
        display: flex;
        align-items: end;
        gap: 8px;
        flex-wrap: wrap;
      }
      .management-actions label,
      .management-actions label span {
        display: block;
      }
      .management-actions label span {
        margin-bottom: 4px;
        color: #70817e;
        font-size: 8px;
        font-weight: 700;
      }
      .management-actions input {
        width: 110px;
        border: 1px solid #dbe5e2;
        border-radius: 8px;
        padding: 9px;
      }
      .management-actions button {
        padding: 9px 11px;
      }
      .filters {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin: 28px 0 15px;
        font-size: 12px;
        color: #70817e;
      }
      .cards {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 16px;
      }
      .cards article {
        background: #fff;
        border: 1px solid #e0e9e7;
        border-radius: 15px;
        padding: 22px;
      }
      .card-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .logo {
        width: 45px;
        height: 45px;
        border-radius: 12px;
        background: #0d3434;
        color: #63dda7;
        display: grid;
        place-items: center;
        font-size: 10px;
        font-weight: 900;
      }
      .tag {
        font-size: 8px;
        font-weight: 800;
        letter-spacing: 0.8px;
        color: #278263;
        background: #e4f7ef;
        padding: 5px 7px;
        border-radius: 20px;
      }
      .cards h2 {
        font-size: 17px;
        margin: 18px 0 3px;
      }
      .cards p {
        font-size: 11px;
        color: #7b8987;
      }
      .quote {
        display: grid;
        grid-template-columns: 1fr 1fr;
        margin: 22px 0;
        padding: 15px 0;
        border-block: 1px solid #edf1f0;
      }
      .quote small,
      .quote strong {
        display: block;
      }
      .quote small {
        font-size: 10px;
        color: #84918f;
      }
      .quote strong {
        margin-top: 4px;
      }
      .buy {
        display: flex;
        gap: 8px;
      }
      .buy input {
        width: 78px;
        border: 1px solid #dbe5e2;
        border-radius: 8px;
        padding: 9px;
      }
      .buy button {
        flex: 1;
        padding: 9px;
      }
      .cancel {
        width: 100%;
        background: #fff0f0;
        color: #af3e3e;
        padding: 9px;
      }
      .empty {
        grid-column: 1/-1;
        text-align: center;
        padding: 80px;
        background: #fff;
        border: 1px dashed #ccd9d6;
        border-radius: 15px;
        color: #778b87;
      }
      .empty i {
        font-size: 40px;
        color: #70a99a;
      }
      @media (max-width: 1100px) {
        .cards {
          grid-template-columns: 1fr 1fr;
        }
        .issuer {
          align-items: start;
          flex-direction: column;
        }
        .instrument-row {
          align-items: start;
          flex-direction: column;
        }
      }
      @media (max-width: 700px) {
        .cards {
          grid-template-columns: 1fr;
        }
        header {
          align-items: start;
          gap: 20px;
        }
        header button {
          font-size: 0;
        }
        header button i {
          font-size: 14px;
        }
        .instrument-summary {
          min-width: 0;
          width: 100%;
        }
        .stock-metrics {
          grid-template-columns: 1fr 1fr;
        }
        .management-actions {
          display: grid;
          grid-template-columns: 1fr;
          width: 100%;
        }
        .management-actions input,
        .management-actions button {
          width: 100%;
        }
      }
    `,
  ],
})
export class MarketComponent implements OnInit {
  readonly auth = inject(AuthService);
  private api = inject(ApiService);
  private fb = inject(FormBuilder);
  private confirmation = inject(ConfirmationService);
  private notifications = inject(NotificationService);
  offers = signal<Offer[]>([]);
  instruments = signal<Instrument[]>([]);
  showOffer = signal(false);
  readonly actionsMarche = computed<readonly ActionTechnique[]>(() => {
    const role = this.auth.user()?.role;
    const actions: ActionTechnique[] = [
      {
        action: 'Actualiser',
        description: 'Recharge les instruments et les offres actuellement ouvertes.',
        traitement: 'Deux lectures API sont exécutées ensemble, sans modifier Oracle.',
        resultat: 'Les cartes et les compteurs sont remplacés par les dernières données reçues.',
        icone: 'bi-arrow-clockwise',
      },
    ];
    if (role !== 'ADMIN') {
      actions.unshift({
        action: 'Publier une offre',
        description: 'Réserve une quantité de titres à un prix fixe pour les acheteurs autorisés.',
        traitement:
          'Le serveur contrôle le rôle, la propriété et le stock, puis réserve la quantité dans Oracle.',
        resultat:
          'Une nouvelle carte d’offre apparaît et une notification persistante confirme la réservation.',
        icone: 'bi-plus-square',
        confirmation: true,
      });
      actions.push({
        action: 'Annuler l’offre',
        description: 'Ferme uniquement la quantité restante d’une offre appartenant au vendeur.',
        traitement:
          'Oracle libère les titres encore réservés sans modifier les transactions déjà réalisées.',
        resultat: 'L’offre disparaît du marché et la quantité redevient disponible.',
        icone: 'bi-x-octagon',
        confirmation: true,
      });
    }
    if (role === 'COMPANY') {
      actions.unshift(
        {
          action: 'Émettre',
          description:
            'Crée une action avec son symbole, sa quantité initiale et son prix de référence.',
          traitement:
            'Le serveur vérifie l’unicité du symbole puis crée l’instrument et son stock Oracle.',
          resultat: 'L’instrument apparaît dans la gestion du stock.',
          icone: 'bi-building-up',
          confirmation: true,
        },
        {
          action: 'Appliquer la variation',
          description: 'Augmente ou réduit le stock non vendu de l’instrument.',
          traitement:
            'Oracle refuse toute réduction qui toucherait des titres vendus ou réservés dans une offre.',
          resultat: 'Les quatre indicateurs de stock sont mis à jour avec les valeurs persistées.',
          icone: 'bi-layers',
          confirmation: true,
        },
        {
          action: 'Changer le prix',
          description: 'Met à jour le cours de référence utilisé pour valoriser les portefeuilles.',
          traitement:
            'Le nouveau prix positif est validé et enregistré sur l’instrument dans Oracle.',
          resultat: 'La valorisation non réalisée est recalculée lors du prochain chargement.',
          icone: 'bi-currency-exchange',
          confirmation: true,
        },
      );
    }
    if (role === 'BANK' || role === 'CLIENT') {
      actions.unshift({
        action: 'Acheter',
        description: 'Accepte tout ou partie d’une offre au prix indiqué.',
        traitement:
          'Oracle verrouille l’offre, le solde et les positions, puis débite, crédite et transfère les titres dans une seule transaction ACID.',
        resultat:
          'La transaction est définitive dans Oracle et sa preuve Fabric passe en traitement.',
        icone: 'bi-cart-check',
        confirmation: true,
      });
    }
    return actions;
  });
  readonly etapesAchatSecurise: readonly EtapePedagogique[] = [
    {
      icone: 'bi-person-check',
      etiquette: 'Autorisation',
      titre: 'L’acteur est identifié',
      description:
        'Le rôle, le statut et l’organisation viennent du compte authentifié, jamais du formulaire.',
    },
    {
      icone: 'bi-lock',
      etiquette: 'Concurrence',
      titre: 'Les lignes sont verrouillées',
      description:
        'Oracle verrouille l’offre, les comptes et les positions avant de revérifier quantité et solde.',
    },
    {
      icone: 'bi-arrow-counterclockwise',
      etiquette: 'Atomicité',
      titre: 'Tout réussit ou tout revient en arrière',
      description:
        'Aucun débit, titre ou événement de preuve isolé ne subsiste si une règle échoue.',
    },
  ];
  instrumentForm = this.fb.nonNullable.group({
    symbol: ['', [Validators.required]],
    name: ['', [Validators.required]],
    initialSupply: [1000, [Validators.required, Validators.min(1)]],
    referencePrice: [10, [Validators.required, Validators.min(0.001)]],
  });
  offerForm = this.fb.nonNullable.group({
    instrumentId: ['', [Validators.required]],
    quantity: [10, [Validators.required, Validators.min(1)]],
    unitPrice: [10, [Validators.required, Validators.min(0.001)]],
  });
  ngOnInit(): void {
    this.load();
  }
  load(annoncer = false): void {
    forkJoin({ offers: this.api.offers(), instruments: this.api.instruments() }).subscribe({
      next: (result) => {
        this.offers.set(result.offers);
        this.instruments.set(result.instruments);
        if (annoncer) {
          this.notifications.succes(
            'Marché actualisé',
            `${result.offers.length} offre(s) ouverte(s) et ${result.instruments.length} instrument(s) chargés.`,
            'Cette opération effectue uniquement des lectures et ne modifie aucune donnée Oracle.',
          );
        }
      },
      error: (erreur) =>
        this.notifications.erreur(
          'Échec de l’actualisation',
          erreur,
          'Les dernières données du marché n’ont pas pu être chargées.',
        ),
    });
  }
  ownInstruments(): Instrument[] {
    return this.instruments().filter(
      (instrument) => instrument.issuerId === this.auth.user()?.participantId,
    );
  }
  soldSupply(instrument: Instrument): number {
    return instrument.issuedSupply - instrument.availablePrimarySupply;
  }
  freeSupply(instrument: Instrument): number {
    return instrument.availablePrimarySupply - instrument.reservedPrimarySupply;
  }
  async createInstrument(): Promise<void> {
    if (this.instrumentForm.invalid) {
      this.notifications.erreur(
        'Instrument non créé',
        null,
        'Complétez le symbole, le nom, la quantité et un prix positif.',
      );
      return;
    }
    const valeurs = this.instrumentForm.getRawValue();
    const confirmee = await this.confirmation.demander({
      titre: `Émettre ${valeurs.initialSupply} actions ${valeurs.symbol.toUpperCase()} ?`,
      message: `L’instrument « ${valeurs.name} » sera créé au prix de référence de ${valeurs.referencePrice} TND.`,
      consequence:
        'Oracle créera l’instrument et son stock initial après vérification du rôle et de l’unicité du symbole.',
      libelleValidation: 'Émettre les actions',
    });
    if (!confirmee) return;

    this.api.createInstrument(valeurs).subscribe({
      next: (instrument) => {
        this.notifications.succes(
          'Instrument créé',
          `${instrument.symbol} est disponible avec ${instrument.issuedSupply} actions émises.`,
          'L’instrument et son stock initial sont maintenant persistés dans Oracle.',
        );
        this.instrumentForm.reset({
          symbol: '',
          name: '',
          initialSupply: 1000,
          referencePrice: 10,
        });
        this.load();
      },
      error: (erreur) =>
        this.notifications.erreur('Échec de l’émission', erreur, 'L’instrument n’a pas été créé.'),
    });
  }
  async createOffer(): Promise<void> {
    if (this.offerForm.invalid) {
      this.notifications.erreur(
        'Offre non publiée',
        null,
        'Sélectionnez un instrument, une quantité entière et un prix positif.',
      );
      return;
    }
    const valeurs = this.offerForm.getRawValue();
    const instrument = this.instruments().find((element) => element.id === valeurs.instrumentId);
    const confirmee = await this.confirmation.demander({
      titre: `Publier une offre de ${valeurs.quantity} actions ?`,
      message: `${instrument?.symbol ?? 'Instrument sélectionné'} sera proposé à ${valeurs.unitPrice} TND par action.`,
      consequence:
        'Le serveur vérifiera la propriété des titres et réservera la quantité dans Oracle avant de rendre l’offre visible.',
      libelleValidation: 'Publier l’offre',
    });
    if (!confirmee) return;

    this.api.createOffer(valeurs).subscribe({
      next: (offre) => {
        this.notifications.succes(
          'Offre publiée',
          `${offre.remainingQuantity} actions ${offre.instrument.symbol} sont proposées à ${offre.unitPrice} TND.`,
          'La quantité est réservée : elle ne peut pas être engagée simultanément dans une autre offre.',
        );
        this.showOffer.set(false);
        this.load();
      },
      error: (erreur) =>
        this.notifications.erreur(
          'Échec de la publication',
          erreur,
          'L’offre n’a pas été publiée et aucun titre n’a été réservé.',
        ),
    });
  }
  async adjustSupply(id: string, delta: number): Promise<void> {
    if (!Number.isInteger(delta) || delta === 0) {
      this.notifications.erreur(
        'Variation refusée',
        null,
        'La variation doit être un nombre entier différent de zéro.',
      );
      return;
    }
    const instrumentInitial = this.instruments().find((instrument) => instrument.id === id);
    const quantite = Math.abs(delta);
    const confirmee = await this.confirmation.demander({
      titre: `${delta > 0 ? 'Émettre' : 'Retirer'} ${quantite} action${quantite > 1 ? 's' : ''} ${instrumentInitial?.symbol ?? ''} ?`,
      message: `Le stock total passerait de ${instrumentInitial?.issuedSupply ?? 0} à ${(instrumentInitial?.issuedSupply ?? 0) + delta} actions.`,
      consequence:
        'Oracle appliquera la variation uniquement si elle ne retire aucune action vendue ou réservée dans une offre ouverte.',
      libelleValidation: 'Appliquer la variation',
      danger: delta < 0,
    });
    if (!confirmee) return;

    this.api.adjustInstrumentSupply(id, delta).subscribe({
      next: (instrument) => {
        this.instruments.update((instruments) =>
          instruments.map((current) => (current.id === instrument.id ? instrument : current)),
        );
        this.notifications.succes(
          'Stock mis à jour',
          `${instrument.symbol} compte maintenant ${instrument.issuedSupply} actions émises et ${this.freeSupply(instrument)} libres à proposer.`,
          `Les ${instrument.reservedPrimarySupply} actions déjà réservées dans les offres ouvertes n’ont pas été modifiées.`,
        );
      },
      error: (erreur) =>
        this.notifications.erreur('Échec de la variation', erreur, 'Le stock n’a pas été modifié.'),
    });
  }
  async changePrice(id: string, price: number): Promise<void> {
    if (!price || price <= 0) {
      this.notifications.erreur(
        'Prix refusé',
        null,
        'Le prix de référence doit être strictement positif.',
      );
      return;
    }
    const instrumentInitial = this.instruments().find((instrument) => instrument.id === id);
    const confirmee = await this.confirmation.demander({
      titre: `Changer le prix de ${instrumentInitial?.symbol ?? 'cet instrument'} ?`,
      message: `Le prix de référence passera de ${instrumentInitial?.referencePrice ?? 0} à ${price} TND.`,
      consequence:
        'Oracle mettra à jour le cours de référence utilisé pour calculer les gains non réalisés des portefeuilles.',
      libelleValidation: 'Changer le prix',
    });
    if (!confirmee) return;

    this.api.changeInstrumentPrice(id, price).subscribe({
      next: (instrument) => {
        this.instruments.update((instruments) =>
          instruments.map((current) => (current.id === instrument.id ? instrument : current)),
        );
        this.notifications.succes(
          'Prix de référence modifié',
          `${instrument.symbol} est maintenant valorisé à ${instrument.referencePrice} TND par action.`,
          'Les portefeuilles utiliseront ce prix pour recalculer leur gain non réalisé.',
        );
      },
      error: (erreur) =>
        this.notifications.erreur(
          'Échec du changement de prix',
          erreur,
          'Le prix de référence n’a pas été modifié.',
        ),
    });
  }
  async buy(o: Offer, q: number): Promise<void> {
    if (!Number.isInteger(q) || q < 1) {
      this.notifications.erreur(
        'Achat non lancé',
        null,
        'La quantité à acheter doit être un nombre entier positif.',
      );
      return;
    }
    const confirmee = await this.confirmation.demander({
      titre: `Acheter ${q} actions ${o.instrument.symbol} ?`,
      message: `Le montant total sera de ${(q * o.unitPrice).toFixed(3)} ${o.instrument.currency} auprès de ${o.sellerName}.`,
      consequence:
        'Oracle verrouillera l’offre et les comptes, débitera l’acheteur, créditera le vendeur, transférera les titres et créera l’événement de preuve dans une seule transaction.',
      libelleValidation: 'Confirmer l’achat',
    });
    if (!confirmee) return;

    this.api.execute(o.id, q).subscribe({
      next: (transaction) => {
        this.notifications.succes(
          'Achat validé dans Oracle',
          `${transaction.quantity} actions ${transaction.symbol} ont été achetées pour ${transaction.totalAmount} ${transaction.currency}.`,
          `Transaction ${transaction.id.slice(0, 8)}… créée atomiquement ; la preuve Fabric est maintenant ${transaction.ledgerStatus.toLowerCase()}.`,
        );
        this.load();
      },
      error: (erreur) =>
        this.notifications.erreur(
          'Échec de l’achat',
          erreur,
          'La transaction a été annulée : aucun débit et aucun transfert de titre n’ont été conservés.',
        ),
    });
  }
  async cancel(id: string): Promise<void> {
    const offre = this.offers().find((element) => element.id === id);
    const confirmee = await this.confirmation.demander({
      titre: `Annuler l’offre ${offre?.instrument.symbol ?? ''} ?`,
      message: `${offre?.remainingQuantity ?? 0} action(s) encore proposées seront retirées du marché.`,
      consequence:
        'Oracle fermera le reliquat et libérera les titres réservés. Les achats déjà exécutés resteront inchangés.',
      libelleValidation: 'Annuler l’offre',
      danger: true,
    });
    if (!confirmee) return;

    this.api.cancelOffer(id).subscribe({
      next: (offreAnnulee) => {
        this.notifications.succes(
          'Offre annulée',
          `Le reliquat de l’offre ${offreAnnulee.instrument.symbol} a été retiré du marché.`,
          'Les titres non vendus ont été libérés ; les transactions déjà validées ne sont pas modifiées.',
        );
        this.load();
      },
      error: (erreur) =>
        this.notifications.erreur(
          'Échec de l’annulation',
          erreur,
          'L’offre est restée ouverte et ses titres restent réservés.',
        ),
    });
  }
}
