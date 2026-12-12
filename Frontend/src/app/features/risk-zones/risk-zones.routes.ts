import { Routes } from '@angular/router';
import { RiskZonesPage } from './risk-zones.page';

/** Lazy-loaded routes of the feature. Add list/detail/form routes here. */
export default [
  { path: '', title: 'Zones à risque · GeoRisk Habitat', component: RiskZonesPage },
] satisfies Routes;
