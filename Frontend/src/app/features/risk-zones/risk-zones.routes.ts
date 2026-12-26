import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { map } from 'rxjs';
import { tokenHasAdmin } from '../policies/policy-access';
import { RiskZonesPage } from './risk-zones.page';

/** Display only: the gateway checks the ADMIN role again on the simulation. */
const riskAdminGuard: CanActivateFn = () => {
  const router = inject(Router);
  return inject(AuthService)
    .freshToken()
    .pipe(
      map((token) => (tokenHasAdmin(token) ? true : router.createUrlTree(['/espace/risques']))),
    );
};

/** MS5 — risk-engine-service. Lazy-loaded under /espace/risques. */
export default [
  { path: '', title: 'Zones à risque · GeoRisk Habitat', component: RiskZonesPage },
  {
    path: 'gestion',
    title: 'Gestion des zones · GeoRisk Habitat',
    canActivate: [riskAdminGuard],
    loadComponent: () => import('./risk-zones-admin.page').then((m) => m.RiskZonesAdminPage),
  },
] satisfies Routes;
