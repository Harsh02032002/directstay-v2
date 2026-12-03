/** Sidebar entries. One entry = one route = one page file in src/features. */
export interface NavItem {
  path: string;
  label: string;
  /** false = still served by the v1 app during the migration (link opens v1) */
  migrated: boolean;
}

export const NAV: NavItem[] = [
  { path: '/', label: 'Dashboard', migrated: true },
  { path: '/guests', label: 'Guest Profiles', migrated: true },
  { path: '/front-desk', label: 'Front Office', migrated: false },
  { path: '/pos', label: 'POS & Food', migrated: false },
  { path: '/billing', label: 'Invoices & Billing', migrated: false },
  { path: '/finance', label: 'Finance', migrated: false },
  { path: '/reports', label: 'Reports', migrated: false },
];
