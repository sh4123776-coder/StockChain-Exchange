import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface EtapePedagogique {
  icone: string;
  titre: string;
  description: string;
  etiquette?: string;
}

@Component({
  selector: 'app-encart-pedagogique',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './encart-pedagogique.component.html',
  styleUrl: './encart-pedagogique.component.scss',
})
export class EncartPedagogiqueComponent {
  readonly titre = input.required<string>();
  readonly resume = input.required<string>();
  readonly etapes = input.required<readonly EtapePedagogique[]>();
  readonly precision = input<string>();
  readonly ton = input<'vert' | 'bleu' | 'violet' | 'ambre'>('vert');
}
