/**
 * Domain constants and thresholds for Order Spike (Day 4.8).
 * Single source of truth used by pure rules, UI, and About page.
 */

/** Minimum lead time from now to the earliest stage start (hours). */
export const MIN_LEAD_H = 6;

/** Orders close this many days before pickup unless the baker overrides. */
export const CUTOFF_DAYS = 3;

/** Required deposit fraction of order total (30%). */
export const DEPOSIT_PCT = 0.3;

/** Hours after confirmation before an unpaid deposit releases capacity. */
export const DEPOSIT_DUE_H = 24;

/** Standard pickup hours offered on open bakery days. */
export const PICKUP_HOURS = [10, 12, 14, 16] as const;

/** Ticket height scale on the brass spike: px per work minute. */
export const TICKET_PX_PER_MIN = 0.55;

/** Default baker sub for demo & row-security co-ownership. */
export const DEFAULT_BAKER_SUB = 'demo-admin';
