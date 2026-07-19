import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { ConfirmationService } from '../core/confirmation.service';
import { Instrument } from '../core/models';
import { NotificationService } from '../core/notification.service';
import { MarketComponent } from './market.component';

describe('MarketComponent', () => {
  const instrumentInitial: Instrument = {
    id: 'instrument-1',
    issuerId: 'societe-1',
    issuerName: 'Lumière Énergies SA',
    symbol: 'LUMEN',
    name: 'Lumière Énergies',
    issuedSupply: 1000,
    availablePrimarySupply: 900,
    reservedPrimarySupply: 200,
    referencePrice: 42.5,
    currency: 'TND',
    active: true,
  };

  const instrumentModifie: Instrument = {
    ...instrumentInitial,
    issuedSupply: 1100,
    availablePrimarySupply: 1000,
  };

  const api = {
    offers: vi.fn(() => of([])),
    instruments: vi.fn(() => of([instrumentInitial])),
    adjustInstrumentSupply: vi.fn(() => of(instrumentModifie)),
  };
  const confirmation = {
    demander: vi.fn(() => Promise.resolve(true)),
  };
  const notifications = {
    succes: vi.fn(),
    erreur: vi.fn(),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MarketComponent],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: api },
        { provide: ConfirmationService, useValue: confirmation },
        { provide: NotificationService, useValue: notifications },
        {
          provide: AuthService,
          useValue: {
            user: () => ({ participantId: 'societe-1', role: 'COMPANY' }),
          },
        },
      ],
    }).compileComponents();
    vi.clearAllMocks();
  });

  it('distingue le stock libre des quantités réservées dans les offres', () => {
    const fixture = TestBed.createComponent(MarketComponent);
    const composant = fixture.componentInstance;

    expect(composant.soldSupply(instrumentInitial)).toBe(100);
    expect(composant.freeSupply(instrumentInitial)).toBe(700);
  });

  it('affiche immédiatement les valeurs persistées après une variation confirmée', async () => {
    const fixture = TestBed.createComponent(MarketComponent);
    const composant = fixture.componentInstance;
    composant.instruments.set([instrumentInitial]);

    await composant.adjustSupply(instrumentInitial.id, 100);

    expect(confirmation.demander).toHaveBeenCalled();
    expect(api.adjustInstrumentSupply).toHaveBeenCalledWith(instrumentInitial.id, 100);
    expect(composant.instruments()[0].issuedSupply).toBe(1100);
    expect(composant.freeSupply(composant.instruments()[0])).toBe(800);
    expect(notifications.succes).toHaveBeenCalledWith(
      'Stock mis à jour',
      expect.stringContaining('1100 actions émises'),
      expect.stringContaining('offres ouvertes'),
    );
  });
});
