import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ApiService } from '../core/api.service';
import { Portfolio } from '../core/models';
import { NotificationService } from '../core/notification.service';
import {
  EncartPedagogiqueComponent,
  EtapePedagogique,
} from '../shared/encart-pedagogique.component';
import { ActionTechnique, GuideActionsComponent } from '../shared/guide-actions.component';
@Component({
  standalone: true,
  imports: [CurrencyPipe, DecimalPipe, EncartPedagogiqueComponent, GuideActionsComponent],
  template: `<div class="page">
    <header>
      <p class="eyebrow">ACTIFS</p>
      <h1>Mon portefeuille</h1>
      <p>Positions, coût moyen et performance calculés depuis les journaux Oracle.</p>
    </header>
    <app-encart-pedagogique
      titre="D’où viennent les valeurs du portefeuille ?"
      resume="Les soldes affichés sont des instantanés rapides, toujours justifiables par des écritures immuables."
      [etapes]="etapesPortefeuille"
      precision="Les noms, soldes et positions restent dans Oracle : Fabric ne reçoit qu’une preuve pseudonymisée de chaque transaction."
      ton="bleu"
    />
    <app-guide-actions [actions]="actionsPortefeuille" titre="Calculs affichés sur cette page" />
    <section class="hero">
      <div>
        <small>Valeur de référence</small
        ><strong>{{
          marketValue() | currency: data()?.currency : 'symbol' : '1.3-3' : 'fr'
        }}</strong>
        <p>
          Espèces incluses ·
          {{ data()?.cashBalance | currency: data()?.currency : 'symbol' : '1.3-3' : 'fr' }}
          disponibles
        </p>
      </div>
      <div class="performance">
        <small>Performance non réalisée</small
        ><strong [class.negative]="unrealized() < 0"
          >{{ unrealized() >= 0 ? '+' : ''
          }}{{ unrealized() | currency: data()?.currency : 'symbol' : '1.3-3' : 'fr' }}</strong
        >
      </div>
    </section>
    <section class="table">
      <div class="thead">
        <span>Instrument</span><span>Quantité</span><span>Coût moyen</span
        ><span>Cours référence</span><span>Réalisé</span><span>Non réalisé</span>
      </div>
      @for (p of data()?.positions; track p.instrumentId) {
        <div class="row">
          <span class="instrument"
            ><b>{{ p.symbol }}</b
            ><em>{{ p.name }}</em></span
          ><span
            >{{ p.quantity | number: '1.0-0' : 'fr'
            }}<small>{{ p.reservedQuantity }} réservées</small></span
          ><span>{{ p.averageCost | currency: p.currency : 'symbol' : '1.3-3' : 'fr' }}</span
          ><span>{{ p.referencePrice | currency: p.currency : 'symbol' : '1.3-3' : 'fr' }}</span
          ><span [class.negative]="p.realizedProfit < 0">{{
            p.realizedProfit | currency: p.currency : 'symbol' : '1.3-3' : 'fr'
          }}</span
          ><span [class.negative]="p.unrealizedProfit < 0" class="positive"
            >{{ p.unrealizedProfit >= 0 ? '+' : ''
            }}{{ p.unrealizedProfit | currency: p.currency : 'symbol' : '1.3-3' : 'fr' }}</span
          >
        </div>
      } @empty {
        <div class="empty">
          <i class="bi bi-wallet2"></i>
          <h2>Portefeuille vide</h2>
          <p>Vos achats apparaîtront ici après validation.</p>
        </div>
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
      header > p:last-child {
        color: #72817f;
      }
      .hero {
        margin: 30px 0 20px;
        border-radius: 18px;
        padding: 30px 35px;
        color: white;
        background:
          radial-gradient(circle at 85% 30%, #65dcaa44, transparent 25%),
          linear-gradient(120deg, #092d30, #0d4b40);
        display: flex;
        justify-content: space-between;
        align-items: end;
      }
      .hero small,
      .hero strong {
        display: block;
      }
      .hero small {
        color: #9fb9b4;
        font-size: 11px;
      }
      .hero strong {
        font-size: 35px;
        margin: 6px 0;
      }
      .hero p {
        font-size: 11px;
        color: #9fb9b4;
      }
      .performance {
        text-align: right;
      }
      .performance strong {
        font-size: 20px;
        color: #5ee0a9;
      }
      .table {
        background: #fff;
        border: 1px solid #e1e9e7;
        border-radius: 15px;
        overflow: hidden;
      }
      .thead,
      .row {
        display: grid;
        grid-template-columns: 1.4fr repeat(5, 1fr);
        align-items: center;
        gap: 12px;
        padding: 15px 22px;
      }
      .thead {
        background: #f8faf9;
        color: #82908e;
        font-size: 10px;
        text-transform: uppercase;
        letter-spacing: 0.7px;
        font-weight: 700;
      }
      .row {
        border-top: 1px solid #edf1f0;
        font-size: 12px;
      }
      .instrument b,
      .instrument em,
      .row small {
        display: block;
      }
      .instrument b {
        font-size: 13px;
      }
      .instrument em,
      .row small {
        font-size: 10px;
        color: #83918f;
        font-style: normal;
        margin-top: 3px;
      }
      .positive {
        color: #138a5e;
      }
      .negative {
        color: #c24b4b !important;
      }
      .empty {
        padding: 80px;
        text-align: center;
        color: #7b8c89;
      }
      .empty i {
        font-size: 38px;
      }
      @media (max-width: 900px) {
        .thead {
          display: none;
        }
        .row {
          grid-template-columns: 1fr 1fr 1fr;
        }
        .row span:nth-child(4),
        .row span:nth-child(5) {
          display: none;
        }
      }
      @media (max-width: 700px) {
        .page {
          padding: 24px 16px 36px;
        }
        h1 {
          font-size: 30px;
        }
        .hero {
          align-items: flex-start;
          flex-direction: column;
          gap: 18px;
          padding: 22px;
        }
        .hero strong {
          font-size: 28px;
        }
        .performance {
          text-align: left;
        }
        .row {
          grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
          padding: 16px;
        }
        .row .instrument {
          grid-column: 1 / -1;
        }
        .empty {
          padding: 48px 20px;
        }
      }
    `,
  ],
})
export class PortfolioComponent implements OnInit {
  private api = inject(ApiService);
  private notifications = inject(NotificationService);
  data = signal<Portfolio | null>(null);
  readonly actionsPortefeuille: readonly ActionTechnique[] = [
    {
      action: 'Valeur de référence',
      description: 'Présente la valeur totale du compte avec les espèces et les titres détenus.',
      traitement:
        'Chaque position est multipliée par le prix de référence actuel, puis ajoutée au solde de liquidités Oracle.',
      resultat: 'Le montant global et les espèces disponibles sont affichés séparément.',
      icone: 'bi-calculator',
    },
    {
      action: 'Performance non réalisée',
      description: 'Estime le gain ou la perte des titres qui n’ont pas encore été vendus.',
      traitement:
        'Le cours de référence est comparé au coût moyen pondéré calculé depuis les achats enregistrés.',
      resultat: 'Un montant positif ou négatif apparaît sans créer de mouvement financier.',
      icone: 'bi-graph-up-arrow',
    },
    {
      action: 'Tableau des positions',
      description:
        'Détaille la quantité, les réservations, les coûts et les gains de chaque action.',
      traitement:
        'Les instantanés de positions sont relus et restent justifiables par les écritures immuables de titres.',
      resultat: 'Chaque instrument apparaît sur une ligne avec ses six indicateurs.',
      icone: 'bi-table',
    },
  ];
  readonly etapesPortefeuille: readonly EtapePedagogique[] = [
    {
      icone: 'bi-journal-plus',
      etiquette: 'Traçabilité',
      titre: 'Écritures ajoutées, jamais réécrites',
      description:
        'Chaque mouvement d’espèces et de titres produit une nouvelle ligne de journal horodatée.',
    },
    {
      icone: 'bi-calculator',
      etiquette: 'Méthode financière',
      titre: 'Coût moyen pondéré',
      description:
        'Le prix de revient unitaire évolue selon les quantités et prix réellement achetés.',
    },
    {
      icone: 'bi-graph-up-arrow',
      etiquette: 'Valorisation',
      titre: 'Gain réalisé ou non réalisé',
      description:
        'Une vente produit le gain réalisé ; le cours de référence estime le gain encore latent.',
    },
  ];
  unrealized = computed(
    () => this.data()?.positions.reduce((s, p) => s + p.unrealizedProfit, 0) ?? 0,
  );
  marketValue = computed(() => {
    let d = this.data();
    return (
      (d?.cashBalance ?? 0) +
      (d?.positions.reduce((s, p) => s + p.referencePrice * p.quantity, 0) ?? 0)
    );
  });
  ngOnInit(): void {
    this.api.portfolio().subscribe({
      next: (portefeuille) => this.data.set(portefeuille),
      error: (erreur) =>
        this.notifications.erreur(
          'Portefeuille indisponible',
          erreur,
          'Le solde et les positions n’ont pas pu être chargés.',
        ),
    });
  }
}
