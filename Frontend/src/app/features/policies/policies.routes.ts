import { Routes } from '@angular/router';
import { PoliciesPage } from './policies.page';

/** Lazy-loaded routes of the feature. Add list/detail/form routes here. */
export default [
  { path: '', title: 'Mes contrats · GeoRisk Habitat', component: PoliciesPage },
] satisfies Routes;
