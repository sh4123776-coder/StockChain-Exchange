import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Offer, Portfolio, Trade } from '../core/models';

@Component({
  standalone: true,
  imports: [CurrencyPipe, DatePipe, DecimalPipe, RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit {
  readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  readonly loading = signal(true);
  readonly portfolio = signal<Portfolio | null>(null);
  readonly trades = signal<Trade[]>([]);
  readonly offers = signal<Offer[]>([]);
  readonly today = new Date();
  readonly totalShares = computed(() => this.portfolio()?.positions.reduce((sum, p) => sum + p.quantity, 0) ?? 0);
  readonly unrealized = computed(() => this.portfolio()?.positions.reduce((sum, p) => sum + p.unrealizedProfit, 0) ?? 0);
  readonly confirmed = computed(() => this.trades().filter(t => t.ledgerStatus === 'CONFIRMED').length);

  ledgerLabel(status: string): string {
    return ({ PENDING: 'En attente', SUBMITTING: 'Soumission', CONFIRMED: 'Confirmée', RETRYING: 'Nouvel essai', DEAD_LETTER: 'Action requise' } as Record<string, string>)[status] ?? status;
  }

  ngOnInit(): void {
    forkJoin({ portfolio: this.api.portfolio(), trades: this.api.trades(), offers: this.api.offers() }).subscribe({
      next: result => { this.portfolio.set(result.portfolio); this.trades.set(result.trades); this.offers.set(result.offers); this.loading.set(false); },
      error: () => this.loading.set(false)
    });
  }
}
