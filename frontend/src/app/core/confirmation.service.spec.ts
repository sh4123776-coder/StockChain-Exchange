import { TestBed } from '@angular/core/testing';
import { ConfirmationService } from './confirmation.service';

describe('ConfirmationService', () => {
  it('attend une validation explicite avant de poursuivre une action', async () => {
    TestBed.configureTestingModule({});
    const service = TestBed.inject(ConfirmationService);
    const resultat = service.demander({
      titre: 'Confirmer l’achat ?',
      message: 'Une transaction sera créée.',
      consequence: 'Oracle appliquera les mouvements atomiquement.',
    });

    expect(service.demande()?.titre).toBe('Confirmer l’achat ?');

    service.confirmer();

    await expect(resultat).resolves.toBe(true);
    expect(service.demande()).toBeNull();
  });
});
