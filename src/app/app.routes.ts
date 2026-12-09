import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import { AccountPage } from './pages/account.page';
import { AnnouncePage } from './pages/announce.page';
import { CenterPage } from './pages/center.page';
import { LoginPage } from './pages/login.page';
import { LotDetailPage } from './pages/lot-detail.page';
import { LotsPage } from './pages/lots.page';
import { PricesPage } from './pages/prices.page';
import { ShellPage } from './pages/shell.page';

export const routes: Routes = [
  { path: 'login', component: LoginPage },
  {
    path: '',
    component: ShellPage,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'cuenta', pathMatch: 'full' },
      { path: 'cuenta', component: AccountPage },
      { path: 'lotes', component: LotsPage },
      { path: 'precios', component: PricesPage },
      { path: 'anunciar', component: AnnouncePage },
      { path: 'centro', component: CenterPage },
      { path: 'lote/:codigo', component: LotDetailPage },
    ],
  },
  { path: '**', redirectTo: 'cuenta' },
];
