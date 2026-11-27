/**
 * App configuration. No React imports here: tools/seed-fabric.mjs loads this file in Node.
 */
import type { Persona } from '@x10/shared/identity';
import type { AppConfig } from '@x10/shared/runtime';

import { defs, type Schema } from './model';
import { seed } from './seed';

export const personas: Persona[] = [
  { sub: 'demo-admin', name: 'Alex Rivera', email: 'alex@example.com', isAdmin: true, role: 'Baker' },
  { sub: 'demo-customer', name: 'Sam Taylor', email: 'sam@example.com', isAdmin: false, role: 'Customer' },
];

export const config: AppConfig<Schema> = {
  appId: 'order-spike',
  title: 'Order Spike',
  tagline: 'Capable-to-promise bakery pre-order capacity',
  accent: 'magenta',
  // Custom 24x24 brass ticket spike + impaled chit glyph
  logoPaths: [
    'M12 3v16',
    'M6 19h12',
    'M8 8h8l-1 4H7l1-4Z',
    'M9 13h7l-1 3H8l1-3Z',
  ],
  defs,
  personas,
  seed,
  nav: [
    { to: '/', label: 'The Spike', end: true },
    { to: '/order', label: 'Ordering Window' },
    { to: '/bake-plan', label: 'Bake Plan' },
    { to: '/waitlist', label: 'Waitlist' },
    { to: '/shelf', label: 'Pickup Shelf' },
    { to: '/about', label: 'About' },
  ],
};
