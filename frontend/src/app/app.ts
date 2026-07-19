import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';
import { ConfirmationService } from './core/confirmation.service';
import { NotificationService } from './core/notification.service';
import { CentreNotificationsComponent } from './shared/centre-notifications.component';
import { DialogueConfirmationComponent } from './shared/dialogue-confirmation.component';

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    CentreNotificationsComponent,
    DialogueConfirmationComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly confirmation = inject(ConfirmationService);
  private readonly notifications = inject(NotificationService);
  readonly isAdmin = computed(() => this.auth.user()?.role === 'ADMIN');
  readonly canAccessFunding = computed(() => ['CLIENT', 'BANK'].includes(this.auth.user()?.role ?? ''));
  async logout(): Promise<void> {
    const confirmee = await this.confirmation.demander({
      titre: 'Se déconnecter de StockChain ?',
      message: 'La session active sera fermée sur cet appareil.',
      consequence:
        'Le jeton de renouvellement est invalidé côté serveur, puis les informations d’accès en mémoire sont supprimées.',
      libelleValidation: 'Se déconnecter',
    });
    if (!confirmee) return;

    this.auth.logout().subscribe({
      next: () => {
        this.notifications.succes(
          'Déconnexion terminée',
          'La session a été fermée correctement.',
          'Le jeton de renouvellement a été révoqué et le jeton JWT a été retiré de la mémoire.',
        );
        this.router.navigateByUrl('/connexion');
      },
      error: (erreur) =>
        this.notifications.erreur(
          'Échec de la déconnexion',
          erreur,
          'La session n’a pas pu être fermée correctement.',
        ),
    });
  }
}
