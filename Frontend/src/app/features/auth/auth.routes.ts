import { Routes } from '@angular/router';

const TITLE = 'GeoRisk Habitat';

export default [
  {
    path: 'connexion',
    title: `Connexion · ${TITLE}`,
    loadComponent: () => import('./login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'inscription',
    title: `Devenir membre · ${TITLE}`,
    loadComponent: () => import('./register/register.page').then((m) => m.RegisterPage),
  },
  {
    path: 'mot-de-passe-oublie',
    title: `Mot de passe oublié · ${TITLE}`,
    loadComponent: () =>
      import('./forgot-password/forgot-password.page').then((m) => m.ForgotPasswordPage),
  },
] satisfies Routes;
