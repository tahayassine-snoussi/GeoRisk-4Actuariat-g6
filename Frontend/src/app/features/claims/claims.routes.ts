import { Routes } from '@angular/router';
import { ClaimsPage } from './claims.page';

/** Lazy-loaded routes of the feature. Add list/detail/form routes here. */
export default [
  { path: '', title: 'Mes sinistres · GeoRisk Habitat', component: ClaimsPage },
] satisfies Routes;
