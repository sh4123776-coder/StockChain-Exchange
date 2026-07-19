import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { ConfirmationService } from '../core/confirmation.service';
import {
  BankChangeRequest,
  BankFundingOverview,
  BankOption,
  ClientFundingOverview,
  FundingRequest,
} from '../core/models';
import { NotificationService } from '../core/notification.service';
import {
  EncartPedagogiqueComponent,
  EtapePedagogique,
} from '../shared/encart-pedagogique.component';
import { ActionTechnique, GuideActionsComponent } from '../shared/guide-actions.component';

@Component({
  standalone: true,
  imports: [
    CurrencyPipe,
    DatePipe,
    ReactiveFormsModule,
    EncartPedagogiqueComponent,
    GuideActionsComponent,
  ],
  template: `<div class="page">
    <header>
      <p class="eyebrow">COURTAGE ET CONSERVATION</p>
      <h1>Financement</h1>
      <p>Comptes clients, fonds cantonnés et demandes traitées par la banque conservatrice.</p>
    </header>

    <app-encart-pedagogique
      titre="Pourquoi les liquidités sont-elles séparées ?"
      resume="Le compte propriétaire de la banque ne sert jamais à financer directement un dépôt client."
      [etapes]="etapesFinancement"
      precision="Ces opérations restent dans Oracle. Fabric reçoit uniquement les preuves des transactions boursières finalisées."
      ton="bleu"
    />
    <app-guide-actions [actions]="actionsFinancement" />

    @if (auth.user()?.role === 'CLIENT' && clientOverview(); as overview) {
      <section class="stats three">
        <article><small>Banque conservatrice</small><strong>{{ overview.bankName }}</strong><em>{{ relationLabel(overview.relationshipStatus) }}</em></article>
        <article><small>Solde disponible</small><strong>{{ overview.availableBalance | currency: overview.currency : 'symbol' : '1.3-3' : 'fr' }}</strong><em>Compte espèces client</em></article>
        <article><small>Fonds cantonnés par la banque</small><strong>{{ overview.segregatedBankBalance | currency: overview.currency : 'symbol' : '1.3-3' : 'fr' }}</strong><em>Séparés des fonds propriétaires</em></article>
      </section>

      <section class="columns">
        <article class="panel form-panel">
          <h2>Nouvelle demande</h2>
          <p>Le mouvement sera exécuté uniquement après validation de votre banque.</p>
          <form [formGroup]="fundingForm" (ngSubmit)="createFundingRequest()">
            <label>Type<select formControlName="type"><option value="DEPOSIT">Dépôt</option><option value="WITHDRAWAL">Retrait</option></select></label>
            <label>Montant<input type="number" min="0.001" step="0.001" formControlName="amount" /></label>
            <button [disabled]="fundingForm.invalid">Envoyer la demande</button>
          </form>
        </article>
        <article class="panel form-panel">
          <h2>Changer de banque</h2>
          <p>La banque cible doit accepter le transfert de conservation.</p>
          <form [formGroup]="bankChangeForm" (ngSubmit)="createBankChange()">
            <label>Nouvelle banque<select formControlName="targetBankId"><option value="" disabled>Choisissez une banque</option>@for (bank of availableTargetBanks(); track bank.id) {<option [value]="bank.id">{{ bank.name }}</option>}</select></label>
            <button [disabled]="bankChangeForm.invalid || overview.relationshipStatus === 'TRANSFER_PENDING'">Demander le transfert</button>
          </form>
        </article>
      </section>

      <section class="panel table-panel">
        <div class="panel-head"><h2>Demandes de dépôt et retrait</h2><span>{{ overview.requests.length }} opération(s)</span></div>
        @for (request of overview.requests; track request.id) {
          <div class="request-row">
            <span class="type" [class.withdrawal]="request.type === 'WITHDRAWAL'"><i class="bi" [class.bi-arrow-down-left]="request.type === 'DEPOSIT'" [class.bi-arrow-up-right]="request.type === 'WITHDRAWAL'"></i></span>
            <div><strong>{{ request.type === 'DEPOSIT' ? 'Dépôt' : 'Retrait' }}</strong><small>{{ request.createdAt | date: 'dd/MM/yyyy HH:mm' }}</small></div>
            <b>{{ request.amount | currency: overview.currency : 'symbol' : '1.3-3' : 'fr' }}</b>
            <span class="status" [attr.data-status]="request.status">{{ statusLabel(request.status) }}</span>
            <div class="row-actions">@if (request.rejectionReason) {<small>{{ request.rejectionReason }}</small>} @if (request.status === 'PENDING') {<button class="secondary" (click)="cancelFunding(request)">Annuler</button>}</div>
          </div>
        } @empty { <div class="empty">Aucune demande de financement.</div> }
      </section>

      <section class="panel table-panel">
        <div class="panel-head"><h2>Demandes de changement de banque</h2><span>{{ bankChangeRequests().length }} demande(s)</span></div>
        @for (request of bankChangeRequests(); track request.id) {
          <div class="change-row"><div><strong>{{ request.currentBankName }} → {{ request.targetBankName }}</strong><small>{{ request.createdAt | date: 'dd/MM/yyyy HH:mm' }}</small></div><span class="status" [attr.data-status]="request.status">{{ statusLabel(request.status) }}</span><div>@if (request.rejectionReason) {<small>{{ request.rejectionReason }}</small>} @if (request.status === 'PENDING') {<button class="secondary" (click)="cancelBankChange(request)">Annuler</button>}</div></div>
        } @empty { <div class="empty">Aucun transfert de conservation demandé.</div> }
      </section>
    }

    @if (auth.user()?.role === 'BANK' && bankOverview(); as overview) {
      <section class="stats three">
        <article><small>Liquidité propriétaire</small><strong>{{ overview.proprietaryBalance | currency: overview.currency : 'symbol' : '1.3-3' : 'fr' }}</strong><em>Achats et ventes de la banque</em></article>
        <article><small>Fonds clients cantonnés</small><strong>{{ overview.clientMoneyBalance | currency: overview.currency : 'symbol' : '1.3-3' : 'fr' }}</strong><em>Indépendants du compte propriétaire</em></article>
        <article><small>Compte de règlement</small><strong>{{ overview.settlementBalance | currency: overview.currency : 'symbol' : '1.3-3' : 'fr' }}</strong><em>{{ overview.pendingRequests }} demande(s) en attente</em></article>
      </section>

      <section class="panel table-panel">
        <div class="panel-head"><h2>Dépôts et retraits à traiter</h2><span>Clients de {{ overview.bankName }}</span></div>
        @for (request of bankFundingRequests(); track request.id) {
          <div class="bank-request-row">
            <div><strong>{{ request.clientName }}</strong><small>{{ request.type === 'DEPOSIT' ? 'Dépôt' : 'Retrait' }} · {{ request.createdAt | date: 'dd/MM/yyyy HH:mm' }}</small></div>
            <b>{{ request.amount | currency: overview.currency : 'symbol' : '1.3-3' : 'fr' }}</b>
            <span class="status" [attr.data-status]="request.status">{{ statusLabel(request.status) }}</span>
            <div class="decision">@if (request.status === 'PENDING') {<button (click)="approveFunding(request)">Approuver</button><input #reason placeholder="Motif du rejet" /><button class="danger" (click)="rejectFunding(request, reason.value)">Rejeter</button>} @else if (request.rejectionReason) {<small>{{ request.rejectionReason }}</small>}</div>
          </div>
        } @empty { <div class="empty">Aucune demande client reçue.</div> }
      </section>

      <section class="panel table-panel">
        <div class="panel-head"><h2>Nouveaux clients à accepter</h2><span>Transferts vers votre banque</span></div>
        @for (request of bankChangeRequests(); track request.id) {
          <div class="bank-request-row"><div><strong>{{ request.clientName }}</strong><small>{{ request.currentBankName }} → {{ request.targetBankName }}</small></div><span class="status" [attr.data-status]="request.status">{{ statusLabel(request.status) }}</span><div class="decision">@if (request.status === 'PENDING') {<button (click)="approveBankChange(request)">Accepter</button><input #changeReason placeholder="Motif du refus" /><button class="danger" (click)="rejectBankChange(request, changeReason.value)">Refuser</button>} @else if (request.rejectionReason) {<small>{{ request.rejectionReason }}</small>}</div></div>
        } @empty { <div class="empty">Aucune demande de transfert reçue.</div> }
      </section>
    }
  </div>`,
  styles: [`
    :host{display:block}.page{padding:42px clamp(25px,4vw,64px)}.eyebrow{font-size:10px;letter-spacing:1.8px;color:#119a68;font-weight:800;margin:0}h1{font-size:34px;letter-spacing:-1.2px;margin:5px 0}header>p:last-child,.form-panel p{color:#71817e}.stats{display:grid;gap:15px;margin:28px 0 20px}.stats.three{grid-template-columns:repeat(3,1fr)}.stats article,.panel{background:#fff;border:1px solid #e0e9e7;border-radius:14px}.stats article{padding:21px}.stats small,.stats strong,.stats em{display:block}.stats small{color:#788985;font-size:11px}.stats strong{font-size:21px;margin:7px 0}.stats em{font-style:normal;color:#15885f;font-size:10px}.columns{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin:18px 0}.form-panel{padding:22px}.form-panel h2,.panel-head h2{font-size:18px;margin:0 0 5px}.form-panel form{display:grid;grid-template-columns:1fr 1fr auto;gap:10px;align-items:end;margin-top:18px}label{font-size:11px;font-weight:700}input,select{display:block;width:100%;border:1px solid #d7e4e1;border-radius:8px;padding:10px;margin-top:6px;background:white}button{border:0;border-radius:8px;background:#0b493e;color:white;padding:10px 13px;font-weight:700}.secondary{background:#edf4f2;color:#315e54}.danger{background:#fff0ef;color:#ad3e36}.table-panel{overflow:hidden;margin-top:18px}.panel-head{display:flex;justify-content:space-between;align-items:center;padding:18px 21px}.panel-head span{font-size:10px;color:#83918e}.request-row,.bank-request-row,.change-row{display:grid;align-items:center;gap:14px;padding:14px 21px;border-top:1px solid #edf1f0;font-size:12px}.request-row{grid-template-columns:38px 1fr auto 100px minmax(120px,auto)}.bank-request-row{grid-template-columns:1fr auto 110px minmax(260px,auto)}.change-row{grid-template-columns:1fr 110px minmax(150px,auto)}.request-row strong,.request-row small,.bank-request-row strong,.bank-request-row small,.change-row strong,.change-row small{display:block}.request-row small,.bank-request-row small,.change-row small{color:#7f8e8b;margin-top:4px}.type{width:34px;height:34px;border-radius:10px;background:#e2f8ef;color:#11845a;display:grid;place-items:center}.type.withdrawal{background:#fff0e5;color:#b96a2d}.status{font-size:9px;text-transform:uppercase;font-weight:800;color:#92711f}.status[data-status='APPROVED']{color:#148559}.status[data-status='REJECTED'],.status[data-status='CANCELLED']{color:#ac4d48}.row-actions,.decision{display:flex;gap:7px;align-items:center;justify-content:flex-end}.decision input{width:150px;margin:0}.empty{padding:32px;text-align:center;color:#7f8e8b}@media(max-width:1000px){.stats.three,.columns{grid-template-columns:1fr}.form-panel form{grid-template-columns:1fr}.request-row,.bank-request-row,.change-row{grid-template-columns:1fr 1fr}.decision,.row-actions{grid-column:1/-1;justify-content:flex-start}}@media(max-width:700px){.page{padding:24px 16px 36px}.request-row,.bank-request-row,.change-row{grid-template-columns:1fr}.decision{display:grid;grid-template-columns:1fr}.decision input{width:100%}.row-actions{justify-content:flex-start}}
  `],
})
export class FundingComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly confirmation = inject(ConfirmationService);
  private readonly notifications = inject(NotificationService);
  readonly clientOverview = signal<ClientFundingOverview | null>(null);
  readonly bankOverview = signal<BankFundingOverview | null>(null);
  readonly bankFundingRequests = signal<FundingRequest[]>([]);
  readonly bankChangeRequests = signal<BankChangeRequest[]>([]);
  readonly banks = signal<BankOption[]>([]);
  readonly fundingForm = this.fb.nonNullable.group({type: ['DEPOSIT' as const, Validators.required], amount: [1000, [Validators.required, Validators.min(0.001)]]});
  readonly bankChangeForm = this.fb.nonNullable.group({targetBankId: ['', Validators.required]});
  readonly availableTargetBanks = () => this.banks().filter((bank) => bank.id !== this.clientOverview()?.bankId);
  readonly actionsFinancement: readonly ActionTechnique[] = [
    {action:'Envoyer une demande',description:'Transmet un dépôt ou un retrait à la banque conservatrice.',traitement:'Oracle crée une demande en attente sans modifier immédiatement aucun solde.',resultat:'La banque peut ensuite l’approuver ou la rejeter.',icone:'bi-send-check',confirmation:true},
    {action:'Approuver',description:'Exécute le mouvement de règlement demandé.',traitement:'Le serveur verrouille la demande et les trois comptes concernés, puis écrit tous les mouvements dans une seule transaction.',resultat:'Les soldes et journaux sont tous validés, ou tous annulés.',icone:'bi-check2-circle',confirmation:true},
    {action:'Changer de banque',description:'Demande le transfert de la conservation vers une autre banque.',traitement:'La banque cible accepte le rattachement ; les espèces cantonnées sont transférées sans vente des titres.',resultat:'Les quantités, coûts moyens et historiques restent inchangés.',icone:'bi-bank',confirmation:true},
  ];
  readonly etapesFinancement: readonly EtapePedagogique[] = [
    {icone:'bi-person-vcard',etiquette:'Compte client',titre:'Le client conserve son solde',description:'Le solde disponible appartient au client et finance ses achats ou retraits.'},
    {icone:'bi-safe2',etiquette:'Cantonnement',titre:'La banque sépare les fonds',description:'Le total des espèces clients est isolé de la liquidité utilisée pour les opérations propres de la banque.'},
    {icone:'bi-arrow-left-right',etiquette:'Règlement',titre:'Le transfert externe passe par un compte séparé',description:'Un compte de règlement distinct fournit ou reçoit les fonds lors des dépôts et retraits.'},
  ];

  ngOnInit(): void { this.load(); }
  load(): void {
    if (this.auth.user()?.role === 'CLIENT') {
      forkJoin({overview:this.api.clientFunding(),changes:this.api.bankChanges(),banks:this.auth.banks()}).subscribe({next:r=>{this.clientOverview.set(r.overview);this.bankChangeRequests.set(r.changes);this.banks.set(r.banks);},error:e=>this.failure('Financement indisponible',e)});
    } else if (this.auth.user()?.role === 'BANK') {
      forkJoin({overview:this.api.bankFunding(),requests:this.api.fundingRequests(),changes:this.api.bankChanges()}).subscribe({next:r=>{this.bankOverview.set(r.overview);this.bankFundingRequests.set(r.requests);this.bankChangeRequests.set(r.changes);},error:e=>this.failure('Espace de conservation indisponible',e)});
    }
  }
  async createFundingRequest(): Promise<void> {
    if (this.fundingForm.invalid) return;
    const value=this.fundingForm.getRawValue(); const label=value.type==='DEPOSIT'?'dépôt':'retrait';
    if (!await this.confirmation.demander({titre:`Demander un ${label} de ${value.amount} TND ?`,message:'La banque recevra cette instruction pour traitement.',consequence:'Aucun solde ne changera avant son approbation.',libelleValidation:'Envoyer la demande'})) return;
    this.api.createFundingRequest(value.type,value.amount).subscribe({next:()=>{this.notifications.succes('Demande envoyée',`Votre ${label} est maintenant en attente.`, 'La demande est enregistrée sans modifier les soldes.');this.load();},error:e=>this.failure('Demande non créée',e)});
  }
  async cancelFunding(request: FundingRequest): Promise<void> { if(!await this.confirmation.demander({titre:'Annuler cette demande ?',message:`La demande de ${request.amount} TND ne sera plus traitée.`,consequence:'Aucun mouvement comptable ne sera créé.',libelleValidation:'Annuler la demande',danger:true}))return; this.api.cancelFundingRequest(request.id).subscribe({next:()=>{this.notifications.succes('Demande annulée','La banque ne peut plus la traiter.');this.load();},error:e=>this.failure('Annulation impossible',e)}); }
  async approveFunding(request: FundingRequest): Promise<void> { if(!await this.confirmation.demander({titre:`Approuver le ${request.type==='DEPOSIT'?'dépôt':'retrait'} de ${request.clientName} ?`,message:`Montant : ${request.amount} TND.`,consequence:'Oracle verrouillera les comptes client, cantonné et de règlement avant de valider tous les mouvements ensemble.',libelleValidation:'Approuver'}))return; this.api.approveFundingRequest(request.id).subscribe({next:r=>{this.notifications.succes(r.status==='APPROVED'?'Demande approuvée':'Demande rejetée',r.status==='APPROVED'?'Les trois comptes ont été mis à jour atomiquement.':r.rejectionReason ?? 'Le solde client était insuffisant.');this.load();},error:e=>this.failure('Traitement impossible',e)}); }
  async rejectFunding(request: FundingRequest, reason: string): Promise<void> { if(!reason.trim()){this.notifications.erreur('Motif obligatoire',null,'Saisissez la raison du rejet.');return;} if(!await this.confirmation.demander({titre:`Rejeter la demande de ${request.clientName} ?`,message:reason,consequence:'La demande sera clôturée sans modifier les soldes.',libelleValidation:'Rejeter',danger:true}))return; this.api.rejectFundingRequest(request.id,reason).subscribe({next:()=>{this.notifications.succes('Demande rejetée','Le client verra le motif et aucun solde n’a changé.');this.load();},error:e=>this.failure('Rejet impossible',e)}); }
  async createBankChange(): Promise<void> { if(this.bankChangeForm.invalid)return; const bank=this.banks().find(b=>b.id===this.bankChangeForm.getRawValue().targetBankId); if(!await this.confirmation.demander({titre:`Transférer le compte vers ${bank?.name} ?`,message:'La banque cible devra accepter la relation de conservation.',consequence:'Les positions ne seront ni vendues ni recréées.',libelleValidation:'Demander le transfert'}))return; this.api.createBankChange(bank!.id).subscribe({next:()=>{this.notifications.succes('Transfert demandé',`${bank!.name} doit maintenant accepter votre demande.`);this.load();},error:e=>this.failure('Transfert non créé',e)}); }
  async cancelBankChange(request: BankChangeRequest): Promise<void> { if(!await this.confirmation.demander({titre:'Annuler le changement de banque ?',message:`Le rattachement actuel à ${request.currentBankName} sera conservé.`,consequence:'Aucun compte ni titre ne sera déplacé.',libelleValidation:'Annuler',danger:true}))return; this.api.cancelBankChange(request.id).subscribe({next:()=>{this.notifications.succes('Transfert annulé','Votre banque actuelle reste inchangée.');this.load();},error:e=>this.failure('Annulation impossible',e)}); }
  async approveBankChange(request: BankChangeRequest): Promise<void> { if(!await this.confirmation.demander({titre:`Accepter ${request.clientName} comme client ?`,message:`Le compte sera transféré depuis ${request.currentBankName}.`,consequence:'Les fonds cantonnés seront déplacés atomiquement ; les titres et leurs coûts resteront inchangés.',libelleValidation:'Accepter'}))return; this.api.approveBankChange(request.id).subscribe({next:()=>{this.notifications.succes('Client accepté','Le rattachement et les fonds cantonnés ont été transférés.');this.load();},error:e=>this.failure('Acceptation impossible',e)}); }
  async rejectBankChange(request: BankChangeRequest, reason: string): Promise<void> { if(!reason.trim()){this.notifications.erreur('Motif obligatoire',null,'Saisissez la raison du refus.');return;} if(!await this.confirmation.demander({titre:`Refuser le transfert de ${request.clientName} ?`,message:reason,consequence:'Le client restera rattaché à sa banque actuelle.',libelleValidation:'Refuser',danger:true}))return; this.api.rejectBankChange(request.id,reason).subscribe({next:()=>{this.notifications.succes('Transfert refusé','Le rattachement actuel du client est conservé.');this.load();},error:e=>this.failure('Refus impossible',e)}); }
  statusLabel(status:string):string{return ({PENDING:'En attente',APPROVED:'Approuvée',REJECTED:'Rejetée',CANCELLED:'Annulée'} as Record<string,string>)[status]??status;}
  relationLabel(status:string):string{return status==='TRANSFER_PENDING'?'Transfert en attente':'Relation active';}
  private failure(title:string,error:unknown):void{this.notifications.erreur(title,error,'Aucune donnée comptable n’a été modifiée.');}
}
