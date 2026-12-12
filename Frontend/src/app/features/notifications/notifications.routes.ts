import { Routes } from '@angular/router';
import { NotificationsPage } from './notifications.page';

/** Lazy-loaded routes of the feature. Add list/detail/form routes here. */
export default [
  { path: '', title: 'Notifications · GeoRisk Habitat', component: NotificationsPage },
] satisfies Routes;
