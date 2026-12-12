import { Routes } from '@angular/router';
import { QuotesPage } from './quotes.page';

/** Lazy-loaded routes of the feature. Add list/detail/form routes here. */
export default [
  { path: '', title: 'Mes devis · GeoRisk Habitat', component: QuotesPage },
] satisfies Routes;
