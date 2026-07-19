import { TestBed } from '@angular/core/testing';
import { NotificationService } from './notification.service';

describe('NotificationService', () => {
  let service: NotificationService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(NotificationService);
  });

  it('conserve séparément chaque résultat jusqu’à sa fermeture manuelle', () => {
    const premierId = service.succes('Première action', 'Premier résultat');
    service.erreur('Deuxième action', null, 'Deuxième résultat');

    expect(service.notifications()).toHaveLength(2);
    expect(service.notifications().map((notification) => notification.titre)).toEqual([
      'Première action',
      'Deuxième action',
    ]);

    service.fermer(premierId);

    expect(service.notifications()).toHaveLength(1);
    expect(service.notifications()[0].titre).toBe('Deuxième action');
  });
});
