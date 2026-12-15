import { Routes } from '@angular/router';
import { QuoteDetailPage } from './quote-detail.page';
import { QuotesPage } from './quotes.page';

/** Lazy-loaded routes of the feature, under /espace/devis. */
export default [
  { path: '', title: 'Mes devis · GeoRisk Habitat', component: QuotesPage },
  { path: ':id', title: 'Détail du devis · GeoRisk Habitat', component: QuoteDetailPage },
] satisfies Routes;
