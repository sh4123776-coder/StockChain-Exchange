import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ApiService } from '../core/api.service';
import { ConfirmationService } from '../core/confirmation.service';
import { Trade } from '../core/models';
import { NotificationService } from '../core/notification.service';
import {
  EncartPedagogiqueComponent,
  EtapePedagogique,
} from '../shared/encart-pedagogique.component';
import { ActionTechnique, GuideActionsComponent } from '../shared/guide-actions.component';
@Component({
  standalone: true,
  imports: [CurrencyPipe, DatePipe, EncartPedagogiqueComponent, GuideActionsComponent],
  template: `<div class="page">
    <header>
      <p class="eyebrow">AUDIT FINANCIER</p>
      <h1>Historique des transactions</h1>
      <p>Chaque opération Oracle est rapprochée de sa preuve blockchain.</p>
    </header>
    <app-encart-pedagogique
      titre="Que vérifie le bouton « Vérifier » ?"
      resume="StockChain recalcule l’empreinte canonique de la transaction et la compare à la preuve conservée par Fabric."
      [etapes]="etapesVerification"
      precision="Une seule modification de quantité, prix, acteur ou horodatage produirait une empreinte différente."
      ton="violet"
    />
    <app-guide-actions [actions]="actionsTransactions" />
    <section class="timeline">
      @for (t of trades(); track t.id) {
        <article>
          <div class="dot" [class.confirmed]="t.ledgerStatus === 'CONFIRMED'">
            <i
              class="bi"
              [class.bi-check2]="t.ledgerStatus === 'CONFIRMED'"
              [class.bi-clock]="t.ledgerStatus !== 'CONFIRMED'"
            ></i>
          </div>
          <div class="trade">
            <div class="head">
              <div>
                <span class="symbol">{{ t.symbol }}</span
                ><strong
                  >{{ t.quantity }} actions ·
                  {{ t.totalAmount | currency: t.currency : 'symbol' : '1.3-3' : 'fr' }}</strong
                >
              </div>
              <span class="ledger" [class.confirmed]="t.ledgerStatus === 'CONFIRMED'">{{
                label(t.ledgerStatus)
              }}</span>
            </div>
            <p>{{ t.sellerName }} <i class="bi bi-arrow-right"></i> {{ t.buyerName }}</p>
            <div class="meta">
              <span
                ><i class="bi bi-calendar3"></i>
                {{ t.occurredAt | date: 'dd/MM/yyyy HH:mm' : '' : 'fr' }}</span
              ><span><i class="bi bi-hash"></i> {{ t.id.slice(0, 12) }}…</span
              ><button (click)="verify(t)"><i class="bi bi-shield-check"></i> Vérifier</button>
            </div>
            @if (selected() === t.id) {
              <div class="proof" [class.invalid]="verification()?.valid === false">
                <strong>{{
                  verification()?.valid ? 'Preuve valide' : 'Vérification indisponible'
                }}</strong
                ><code>{{ verification()?.payloadHash }}</code
                ><small
                  >Transaction Fabric :
                  {{ verification()?.fabricTransactionId || 'en attente' }}</small
                >
              </div>
            }
          </div>
        </article>
      } @empty {
        <div class="empty">
          <i class="bi bi-clock-history"></i>
          <h2>Aucune transaction</h2>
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
        max-width: 1100px;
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
        color: #71817e;
      }
      .timeline {
        margin-top: 34px;
      }
      .timeline article {
        display: grid;
        grid-template-columns: 42px 1fr;
        gap: 14px;
        position: relative;
        padding-bottom: 18px;
      }
      .timeline article:not(:last-child):before {
        content: '';
        position: absolute;
        left: 20px;
        top: 40px;
        bottom: -5px;
        border-left: 1px dashed #bed0cb;
      }
      .dot {
        width: 40px;
        height: 40px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: #fff1d9;
        color: #a76b0e;
        border: 4px solid #f4f7f6;
        z-index: 1;
      }
      .dot.confirmed {
        background: #dff7ed;
        color: #0c8155;
      }
      .trade {
        background: #fff;
        border: 1px solid #e0e9e7;
        border-radius: 14px;
        padding: 20px;
      }
      .head {
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .head > div {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .symbol {
        background: #0b3333;
        color: #61dfa7;
        border-radius: 8px;
        padding: 8px;
        font-size: 10px;
        font-weight: 800;
      }
      .ledger {
        font-size: 9px;
        font-weight: 800;
        background: #fff3dd;
        color: #93651d;
        border-radius: 20px;
        padding: 5px 8px;
      }
      .ledger.confirmed {
        background: #e1f7ed;
        color: #147b57;
      }
      .trade > p {
        font-size: 12px;
        color: #71817e;
      }
      .meta {
        display: flex;
        gap: 20px;
        align-items: center;
        padding-top: 13px;
        border-top: 1px solid #edf1f0;
        color: #899693;
        font-size: 10px;
      }
      .meta button {
        margin-left: auto;
        border: 0;
        background: #edf7f3;
        color: #116f50;
        border-radius: 7px;
        padding: 7px 9px;
        font-weight: 700;
      }
      .proof {
        margin-top: 14px;
        padding: 12px;
        background: #effaf5;
        border-radius: 8px;
        color: #176b4e;
      }
      .proof strong,
      .proof code,
      .proof small {
        display: block;
      }
      .proof code {
        word-break: break-all;
        font-size: 10px;
        margin: 6px 0;
      }
      .proof.invalid {
        background: #fff0f0;
        color: #9b3434;
      }
      .empty {
        text-align: center;
        padding: 80px;
        color: #81918e;
      }
      .empty i {
        font-size: 38px;
      }
      @media (max-width: 700px) {
        .page {
          max-width: none;
          padding: 24px 16px 36px;
        }
        h1 {
          font-size: 30px;
        }
        .timeline {
          margin-top: 24px;
        }
        .timeline article {
          grid-template-columns: 28px minmax(0, 1fr);
          gap: 8px;
        }
        .timeline article:not(:last-child):before {
          left: 13px;
          top: 28px;
        }
        .dot {
          border-width: 3px;
          height: 28px;
          width: 28px;
        }
        .trade {
          min-width: 0;
          padding: 14px;
        }
        .head {
          align-items: flex-start;
          flex-direction: column;
          gap: 10px;
        }
        .head > div {
          align-items: flex-start;
          display: grid;
          gap: 8px;
          width: 100%;
        }
        .head strong,
        .trade > p,
        .proof small {
          overflow-wrap: anywhere;
        }
        .meta {
          align-items: stretch;
          flex-direction: column;
          gap: 8px;
        }
        .meta button {
          margin-left: 0;
          width: 100%;
        }
      }
    `,
  ],
})
export class TradesComponent implements OnInit {
  private api = inject(ApiService);
  private confirmation = inject(ConfirmationService);
  private notifications = inject(NotificationService);
  trades = signal<Trade[]>([]);
  selected = signal('');
  verification = signal<{
    valid: boolean;
    payloadHash: string;
    fabricTransactionId: string;
  } | null>(null);
  readonly actionsTransactions: readonly ActionTechnique[] = [
    {
      action: 'Vérifier',
      description: 'Contrôle l’intégrité de la preuve associée à une transaction précise.',
      traitement:
        'Le serveur reconstruit la charge canonique Oracle, recalcule son empreinte et la compare à la preuve lue dans Fabric.',
      resultat:
        'Le détail s’ouvre sous la transaction et une notification persistante indique si la preuve correspond.',
      icone: 'bi-shield-check',
      confirmation: true,
    },
  ];
  readonly etapesVerification: readonly EtapePedagogique[] = [
    {
      icone: 'bi-braces-asterisk',
      etiquette: 'Canonisation',
      titre: 'La même charge est reconstruite',
      description:
        'Les champs essentiels sont ordonnés de façon déterministe sans inclure de donnée personnelle.',
    },
    {
      icone: 'bi-fingerprint',
      etiquette: 'Intégrité',
      titre: 'L’empreinte est recalculée',
      description:
        'Le hachage transforme la charge en une empreinte numérique sensible à toute modification.',
    },
    {
      icone: 'bi-diagram-3',
      etiquette: 'Registre distribué',
      titre: 'La preuve Fabric est comparée',
      description:
        'L’empreinte Oracle doit correspondre à celle approuvée et répliquée par le réseau.',
    },
  ];
  ngOnInit(): void {
    this.api.trades().subscribe({
      next: (transactions) => this.trades.set(transactions),
      error: (erreur) =>
        this.notifications.erreur(
          'Historique indisponible',
          erreur,
          'Les transactions n’ont pas pu être chargées.',
        ),
    });
  }
  label(s: string) {
    return (
      (
        {
          PENDING: 'Preuve en attente',
          SUBMITTING: 'Soumission',
          CONFIRMED: 'Preuve confirmée',
          RETRYING: 'Nouvel essai',
          DEAD_LETTER: 'Action requise',
        } as Record<string, string>
      )[s] ?? s
    );
  }
  async verify(t: Trade): Promise<void> {
    const confirmee = await this.confirmation.demander({
      titre: `Vérifier la transaction ${t.id.slice(0, 8)}… ?`,
      message: `L’intégrité de l’achat de ${t.quantity} actions ${t.symbol} sera contrôlée.`,
      consequence:
        'StockChain recalculera l’empreinte depuis Oracle et la comparera à la preuve répliquée par les pairs Fabric. Aucune donnée ne sera modifiée.',
      libelleValidation: 'Lancer la vérification',
    });
    if (!confirmee) return;

    this.selected.set(t.id);
    this.api.verify(t.id).subscribe({
      next: (resultat) => {
        this.verification.set(resultat);
        if (resultat.valid) {
          this.notifications.succes(
            'Preuve blockchain valide',
            `L’empreinte de la transaction ${t.id.slice(0, 8)}… correspond à celle de Fabric.`,
            `Transaction Fabric : ${resultat.fabricTransactionId || 'identifiant en attente'}.`,
          );
        } else {
          this.notifications.erreur(
            'Preuve non conforme',
            null,
            'L’empreinte Oracle ne correspond pas à la preuve blockchain.',
          );
        }
      },
      error: (erreur) => {
        this.verification.set({
          valid: false,
          payloadHash: t.payloadHash ?? '',
          fabricTransactionId: t.fabricTransactionId ?? '',
        });
        this.notifications.erreur(
          'Vérification indisponible',
          erreur,
          'La preuve n’a pas pu être comparée. La transaction Oracle reste inchangée.',
        );
      },
    });
  }
}
