import { Component, HostListener, inject } from '@angular/core';
import { ConfirmationService } from '../core/confirmation.service';

@Component({
  selector: 'app-dialogue-confirmation',
  standalone: true,
  templateUrl: './dialogue-confirmation.component.html',
  styleUrl: './dialogue-confirmation.component.scss',
})
export class DialogueConfirmationComponent {
  readonly confirmation = inject(ConfirmationService);

  @HostListener('document:keydown.escape')
  fermerAvecEchap(): void {
    this.confirmation.annuler();
  }
}
