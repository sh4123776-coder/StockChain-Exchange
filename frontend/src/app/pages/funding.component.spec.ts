import { TestBed } from '@angular/core/testing';
import { registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { ConfirmationService } from '../core/confirmation.service';
import { NotificationService } from '../core/notification.service';
import { FundingComponent } from './funding.component';

describe('FundingComponent', () => {
  registerLocaleData(localeFr);
  const overview = {
    bankId: 'bank-1',
    bankName: 'Banque Horizon',
    relationshipStatus: 'ACTIVE' as const,
    availableBalance: 1200,
    segregatedBankBalance: 6500,
    currency: 'TND',
    requests: [],
  };
  const api = {
    clientFunding: vi.fn(() => of(overview)),
    bankChanges: vi.fn(() => of([])),
    createFundingRequest: vi.fn(() => of({ id: 'request-1', status: 'PENDING' })),
  };
  const auth = {
    user: () => ({ role: 'CLIENT' }),
    banks: vi.fn(() => of([
      { id: 'bank-1', name: 'Banque Horizon' },
      { id: 'bank-2', name: 'Crédit Méridien' },
    ])),
  };
  const confirmation = { demander: vi.fn(() => Promise.resolve(true)) };
  const notifications = { succes: vi.fn(), erreur: vi.fn() };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FundingComponent],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: api },
        { provide: AuthService, useValue: auth },
        { provide: ConfirmationService, useValue: confirmation },
        { provide: NotificationService, useValue: notifications },
      ],
    }).compileComponents();
    vi.clearAllMocks();
  });

  it('présente séparément le solde client et les fonds cantonnés', () => {
    const fixture = TestBed.createComponent(FundingComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.clientOverview()?.availableBalance).toBe(1200);
    expect(fixture.componentInstance.clientOverview()?.segregatedBankBalance).toBe(6500);
    expect(fixture.nativeElement.textContent).toContain('Compte espèces client');
    expect(fixture.nativeElement.textContent).toContain('Fonds cantonnés par la banque');
  });

  it('crée une demande sans créditer directement le client', async () => {
    const fixture = TestBed.createComponent(FundingComponent);
    fixture.detectChanges();
    fixture.componentInstance.fundingForm.setValue({ type: 'DEPOSIT', amount: 750 });
    await fixture.componentInstance.createFundingRequest();
    expect(confirmation.demander).toHaveBeenCalled();
    expect(api.createFundingRequest).toHaveBeenCalledWith('DEPOSIT', 750);
    expect(notifications.succes).toHaveBeenCalled();
  });
});
