import { Routes } from '@angular/router';
import { authGuard, guestGuard } from '@core/guards/auth.guards';

const TITLE = 'GeoRisk Habitat';

/**
 * Two shells:
 *  - PublicLayout  -> landing + auth pages (no login needed)
 *  - AppLayout     -> /espace/** (login needed). One lazy feature per backend microservice.
 */
export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('@layout/public-layout/public-layout').then((m) => m.PublicLayout),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: `${TITLE} — Assurance habitation et risque d'inondation`,
        loadComponent: () => import('@features/landing/landing.page').then((m) => m.LandingPage),
      },
      {
        path: '',
        canActivate: [guestGuard],
        loadChildren: () => import('@features/auth/auth.routes'),
      },
    ],
  },
  {
    path: 'espace',
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    loadComponent: () => import('@layout/app-layout/app-layout').then((m) => m.AppLayout),
    children: [
      {
        path: '',
        title: `Tableau de bord · ${TITLE}`,
        loadComponent: () =>
          import('@features/dashboard/dashboard.page').then((m) => m.DashboardPage),
      },
      // MS1 — property-service
      { path: 'proprietes', loadChildren: () => import('@features/properties/properties.routes') },
      // MS3 — pricing-service
      { path: 'devis', loadChildren: () => import('@features/quotes/quotes.routes') },
      // MS2 — policy-service
      { path: 'contrats', loadChildren: () => import('@features/policies/policies.routes') },
      // MS4 — claims-service
      { path: 'sinistres', loadChildren: () => import('@features/claims/claims.routes') },
      // MS5 — risk-engine-service (FastAPI)
      { path: 'risques', loadChildren: () => import('@features/risk-zones/risk-zones.routes') },
      // Cross-cutting
      {
        path: 'notifications',
        loadChildren: () => import('@features/notifications/notifications.routes'),
      },
      {
        path: 'profil',
        title: `Mon profil · ${TITLE}`,
        loadComponent: () => import('@features/profile/profile.page').then((m) => m.ProfilePage),
      },
    ],
  },
  {
    path: '**',
    title: `Page introuvable · ${TITLE}`,
    loadComponent: () => import('@features/not-found/not-found.page').then((m) => m.NotFoundPage),
  },
];
