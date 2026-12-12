import { Routes } from '@angular/router';
import { PropertiesPage } from './properties.page';

/** Lazy-loaded routes of the feature. Add list/detail/form routes here. */
export default [
  { path: '', title: 'Mes propriétés · GeoRisk Habitat', component: PropertiesPage },
] satisfies Routes;
