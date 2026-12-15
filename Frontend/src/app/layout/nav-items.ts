export interface NavItem {
  label: string;
  path: string;
  icon: string;
  /** Backend microservice behind the feature (documentation only). */
  service: string;
}

/** Links of the authenticated navbar. Add one line here when a feature is added. */
export const APP_NAV: NavItem[] = [
  { label: 'Propriétés', path: '/espace/proprietes', icon: 'home_work', service: 'MS1' },
  { label: 'Devis', path: '/espace/devis', icon: 'request_quote', service: 'MS3' },
  { label: 'Contrats', path: '/espace/contrats', icon: 'contract', service: 'MS2' },
  { label: 'Sinistres', path: '/espace/sinistres', icon: 'flood', service: 'MS4' },
  { label: 'Zones à risque', path: '/espace/risques', icon: 'map', service: 'MS5' },
];

/** Anchors of the public landing page. */
export const PUBLIC_NAV = [
  { label: 'À propos', fragment: 'a-propos' },
  { label: 'Services', fragment: 'services' },
  { label: 'Comment ça marche', fragment: 'comment-ca-marche' },
  { label: 'Contact', fragment: 'contact' },
] as const;
