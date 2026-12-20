import { Routes } from '@angular/router';
import { ClaimsPage } from './claims.page';
import { claimsAdminGuard } from './claims-access';

const TITLE = 'GeoRisk Habitat';

/** MS4 — claims-service. Lazy-loaded under /espace/sinistres. */
export default [
  { path: '', title: `Mes sinistres · ${TITLE}`, component: ClaimsPage },
  {
    path: 'gestion',
    title: `Gestion des sinistres · ${TITLE}`,
    canActivate: [claimsAdminGuard],
    loadComponent: () => import('./claims-admin.page').then((m) => m.ClaimsAdminPage),
  },
] satisfies Routes;
