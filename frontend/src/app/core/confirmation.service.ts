import { Injectable, signal } from '@angular/core';

export interface DemandeConfirmation {
  titre: string;
  message: string;
  consequence: string;
  libelleValidation?: string;
  danger?: boolean;
}

interface ConfirmationActive extends DemandeConfirmation {
  resoudre: (confirmee: boolean) => void;
}

@Injectable({ providedIn: 'root' })
export class ConfirmationService {
  private readonly confirmationActive = signal<ConfirmationActive | null>(null);
  readonly demande = this.confirmationActive.asReadonly();

  demander(demande: DemandeConfirmation): Promise<boolean> {
    this.annuler();
    return new Promise<boolean>((resoudre) =>
      this.confirmationActive.set({ ...demande, resoudre }),
    );
  }

  confirmer(): void {
    this.terminer(true);
  }

  annuler(): void {
    this.terminer(false);
  }

  private terminer(confirmee: boolean): void {
    const demande = this.confirmationActive();
    if (!demande) return;
    this.confirmationActive.set(null);
    demande.resoudre(confirmee);
  }
}
