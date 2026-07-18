import { HttpClient, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Instrument, Offer, Participant, Portfolio, Trade } from './models';
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  instruments = () => this.http.get<Instrument[]>('/api/v1/instruments');
  offers = () => this.http.get<Offer[]>('/api/v1/offers');
  ownOffers = () => this.http.get<Offer[]>('/api/v1/offers/mine');
  portfolio = () => this.http.get<Portfolio>('/api/v1/portfolio');
  trades = () => this.http.get<Trade[]>('/api/v1/trades');
  participants = () => this.http.get<Participant[]>('/api/v1/admin/participants');
  outbox = () => this.http.get<any[]>('/api/v1/admin/outbox');
  createInstrument = (body: unknown) =>
    this.http.post<Instrument>('/api/v1/company/instruments', body);
  adjustInstrumentSupply = (id: string, delta: number) =>
    this.http.patch<Instrument>(`/api/v1/company/instruments/${id}/supply`, { delta });
  changeInstrumentPrice = (id: string, price: number) =>
    this.http.patch<Instrument>(`/api/v1/company/instruments/${id}/price`, { price });
  createOffer = (body: unknown) => this.http.post<Offer>('/api/v1/offers', body);
  cancelOffer = (id: string) => this.http.post<Offer>(`/api/v1/offers/${id}/cancel`, {});
  execute = (id: string, quantity: number) =>
    this.http.post<Trade>(
      `/api/v1/offers/${id}/executions`,
      { quantity },
      { headers: new HttpHeaders({ 'Idempotency-Key': crypto.randomUUID() }) },
    );
  createOrganization = (body: unknown) =>
    this.http.post<Participant>('/api/v1/admin/organizations', body);
  fund = (id: string, amount: number) =>
    this.http.post(`/api/v1/admin/participants/${id}/funding`, { amount });
  setParticipantStatus = (id: string, status: 'ACTIVE' | 'SUSPENDED') =>
    this.http.patch<Participant>(`/api/v1/admin/participants/${id}/status`, { status });
  retryOutbox = (id: string) => this.http.post(`/api/v1/admin/outbox/${id}/retry`, {});
  verify = (tradeId: string) =>
    this.http.get<{ valid: boolean; payloadHash: string; fabricTransactionId: string }>(
      `/api/v1/ledger/trades/${tradeId}/verify`,
    );
}
