import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import { LoginComponent } from './pages/login.component';
import { RegisterComponent } from './pages/register.component';
import { DashboardComponent } from './pages/dashboard.component';
import { MarketComponent } from './pages/market.component';
import { PortfolioComponent } from './pages/portfolio.component';
import { TradesComponent } from './pages/trades.component';
import { AdminComponent } from './pages/admin.component';
import { ChangePasswordComponent } from './pages/change-password.component';
import { ComprendreComponent } from './pages/comprendre.component';
import { FundingComponent } from './pages/funding.component';

export const routes: Routes = [
  { path: 'connexion', component: LoginComponent },
  { path: 'inscription', component: RegisterComponent },
  { path: 'mot-de-passe', component: ChangePasswordComponent, canActivate: [authGuard] },
  { path: 'tableau-de-bord', component: DashboardComponent, canActivate: [authGuard] },
  { path: 'marche', component: MarketComponent, canActivate: [authGuard] },
  { path: 'portefeuille', component: PortfolioComponent, canActivate: [authGuard] },
  { path: 'transactions', component: TradesComponent, canActivate: [authGuard] },
  { path: 'financement', component: FundingComponent, canActivate: [authGuard] },
  { path: 'comprendre', component: ComprendreComponent, canActivate: [authGuard] },
  { path: 'administration', component: AdminComponent, canActivate: [authGuard] },
  { path: '', pathMatch: 'full', redirectTo: 'tableau-de-bord' },
  { path: '**', redirectTo: 'tableau-de-bord' },
];
