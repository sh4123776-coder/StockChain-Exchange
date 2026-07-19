import { Component, input } from '@angular/core';

export interface ActionTechnique {
  action: string;
  description: string;
  traitement: string;
  resultat: string;
  icone?: string;
  confirmation?: boolean;
}

@Component({
  selector: 'app-guide-actions',
  standalone: true,
  templateUrl: './guide-actions.component.html',
  styleUrl: './guide-actions.component.scss',
})
export class GuideActionsComponent {
  readonly actions = input.required<readonly ActionTechnique[]>();
  readonly titre = input('Actions et traitements en arrière-plan');
}
