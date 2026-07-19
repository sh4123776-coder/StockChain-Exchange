import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { NotificationService } from '../core/notification.service';

@Component({
  selector: 'app-centre-notifications',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './centre-notifications.component.html',
  styleUrl: './centre-notifications.component.scss',
})
export class CentreNotificationsComponent {
  readonly centre = inject(NotificationService);

  icone(type: string): string {
    return (
      {
        SUCCES: 'bi-check-circle-fill',
        ERREUR: 'bi-exclamation-octagon-fill',
        INFORMATION: 'bi-info-circle-fill',
      }[type] ?? 'bi-info-circle-fill'
    );
  }
}
