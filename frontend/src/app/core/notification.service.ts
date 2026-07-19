import { Injectable, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';

export type NotificationType = 'SUCCES' | 'ERREUR' | 'INFORMATION';

export interface NotificationAction {
  id: string;
  type: NotificationType;
  titre: string;
  message: string;
  detailTechnique?: string;
  creeeLe: Date;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly contenu = signal<readonly NotificationAction[]>([]);
  readonly notifications = this.contenu.asReadonly();

  succes(titre: string, message: string, detailTechnique?: string): string {
    return this.ajouter('SUCCES', titre, message, detailTechnique);
  }

  erreur(titre: string, erreur: unknown, messageParDefaut: string): string {
    const message =
      erreur instanceof HttpErrorResponse
        ? (erreur.error?.detail ?? erreur.error?.title ?? messageParDefaut)
        : messageParDefaut;
    const code =
      erreur instanceof HttpErrorResponse
        ? (erreur.error?.code ?? erreur.error?.status ?? (erreur.status || undefined))
        : undefined;

    return this.ajouter(
      'ERREUR',
      titre,
      message,
      code ? `Référence technique : ${code}` : 'Aucune modification n’a été appliquée.',
    );
  }

  information(titre: string, message: string, detailTechnique?: string): string {
    return this.ajouter('INFORMATION', titre, message, detailTechnique);
  }

  fermer(id: string): void {
    this.contenu.update((notifications) =>
      notifications.filter((notification) => notification.id !== id),
    );
  }

  toutFermer(): void {
    this.contenu.set([]);
  }

  private ajouter(
    type: NotificationType,
    titre: string,
    message: string,
    detailTechnique?: string,
  ): string {
    const id = crypto.randomUUID();
    this.contenu.update((notifications) => [
      ...notifications,
      { id, type, titre, message, detailTechnique, creeeLe: new Date() },
    ]);
    return id;
  }
}
