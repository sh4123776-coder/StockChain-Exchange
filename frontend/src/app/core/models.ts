export type Role = 'ADMIN' | 'COMPANY' | 'BANK' | 'CLIENT';
export type LedgerStatus = 'PENDING' | 'SUBMITTING' | 'CONFIRMED' | 'RETRYING' | 'DEAD_LETTER';
export interface User {
  id: string;
  participantId: string;
  email: string;
  displayName: string;
  role: Role;
  status: string;
  passwordChangeRequired: boolean;
}
export interface AuthResponse {
  accessToken: string;
  expiresIn: number;
  user: User;
}
export interface Instrument {
  id: string;
  issuerId: string;
  issuerName: string;
  symbol: string;
  name: string;
  issuedSupply: number;
  availablePrimarySupply: number;
  reservedPrimarySupply: number;
  referencePrice: number;
  currency: string;
  active: boolean;
}
export interface Offer {
  id: string;
  instrument: Instrument;
  sellerId: string;
  sellerName: string;
  sellerType: Role;
  audience: string;
  status: string;
  unitPrice: number;
  originalQuantity: number;
  filledQuantity: number;
  remainingQuantity: number;
  primaryOffer: boolean;
  createdAt: string;
}
export interface Position {
  instrumentId: string;
  symbol: string;
  name: string;
  quantity: number;
  reservedQuantity: number;
  averageCost: number;
  referencePrice: number;
  realizedProfit: number;
  unrealizedProfit: number;
  currency: string;
}
export interface Portfolio {
  cashBalance: number;
  currency: string;
  positions: Position[];
}
export interface Trade {
  id: string;
  offerId: string;
  instrumentId: string;
  symbol: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  currency: string;
  occurredAt: string;
  ledgerStatus: LedgerStatus;
  payloadHash?: string;
  fabricTransactionId?: string;
  confirmedAt?: string;
}
export interface Participant {
  id: string;
  type: Role;
  displayName: string;
  registrationCode?: string;
  status: string;
  createdAt: string;
}
