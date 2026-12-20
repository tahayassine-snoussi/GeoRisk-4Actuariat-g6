import { Routes } from '@angular/router';
import { policyAdminGuard } from './policy-access';

const TITLE = 'GeoRisk Habitat';

/** MS2 — policy-service. Lazy-loaded under /espace/contrats. */
export default [
  {
    path: '',
    title: `Mes contrats · ${TITLE}`,
    loadComponent: () => import('./policies-list.page').then((m) => m.PoliciesListPage),
  },
  {
    path: 'souscrire',
    title: `Souscrire un contrat · ${TITLE}`,
    loadComponent: () => import('./policy-subscribe.page').then((m) => m.PolicySubscribePage),
  },
  {
    path: 'admin',
    title: `Administration des contrats · ${TITLE}`,
    canActivate: [policyAdminGuard],
    loadComponent: () => import('./policies-admin.page').then((m) => m.PoliciesAdminPage),
  },
  {
    path: ':id',
    title: `Détail du contrat · ${TITLE}`,
    loadComponent: () => import('./policy-detail.page').then((m) => m.PolicyDetailPage),
  },
] satisfies Routes;
