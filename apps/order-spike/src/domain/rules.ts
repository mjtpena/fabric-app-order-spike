import type { DayCapacity, MenuItem, Preorder, PreorderLine, PreorderStatus } from '../model';
import { CUTOFF_DAYS, DEPOSIT_DUE_H, DEPOSIT_PCT, MIN_LEAD_H, PICKUP_HOURS } from './config';

export interface WorkContent {
  ovenMin: number;
  decorMin: number;
  packMin: number;
  totalMin: number;
  maxRestH: number;
  maxCoolMin: number;
  maxSetH: number;
  totalPrice: number;
}

/** Rule 1: Calculate work content and waiting times for a set of order lines. */
export function workContent(
  lines: Pick<PreorderLine, 'menuItemId' | 'dozens'>[],
  menuById: Map<string, MenuItem>,
): WorkContent {
  let ovenMin = 0;
  let decorMin = 0;
  let packMin = 0;
  let maxRestH = 0;
  let maxCoolMin = 0;
  let maxSetH = 0;
  let totalPrice = 0;

  for (const line of lines) {
    const item = menuById.get(line.menuItemId);
    if (!item || line.dozens <= 0) continue;
    const batches = Math.ceil(line.dozens / Math.max(1, item.batchDozens));
    ovenMin += batches * item.bakeMin;
    decorMin += line.dozens * item.decorMinPerDozen;
    packMin += line.dozens * item.packMinPerDozen;
    maxRestH = Math.max(maxRestH, item.restHours);
    maxCoolMin = Math.max(maxCoolMin, item.coolMin);
    maxSetH = Math.max(maxSetH, item.setHours);
    totalPrice += line.dozens * item.price;
  }

  const rOven = Math.round(ovenMin);
  const rDecor = Math.round(decorMin);
  const rPack = Math.round(packMin);

  return {
    ovenMin: rOven,
    decorMin: rDecor,
    packMin: rPack,
    totalMin: rOven + rDecor + rPack,
    maxRestH,
    maxCoolMin,
    maxSetH,
    totalPrice: Number(totalPrice.toFixed(2)),
  };
}

export function depositForTotal(total: number): number {
  return Number((total * DEPOSIT_PCT).toFixed(2));
}

export function dayKey(d: Date | string): string {
  const dt = typeof d === 'string' ? new Date(d) : d;
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function formatDayShort(d: Date | string): string {
  const dt = typeof d === 'string' ? new Date(d) : d;
  return dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export function formatTimeShort(d: Date | string): string {
  const dt = typeof d === 'string' ? new Date(d) : d;
  return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
}

/** Rule 5: Confirmed order releases capacity if 30% deposit is unpaid after DEPOSIT_DUE_H (24h). */
export function isDepositReleased(order: Preorder, now: Date): boolean {
  if (order.status !== 'confirmed' || order.depositPaid || !order.confirmedAt) return false;
  const elapsedMs = now.getTime() - new Date(order.confirmedAt).getTime();
  return elapsedMs > DEPOSIT_DUE_H * 3_600_000;
}

/** Whether an order currently holds bakery capacity. */
export function holdsCapacity(order: Preorder, now: Date): boolean {
  if (order.status === 'cancelled' || order.status === 'waitlist') return false;
  if (isDepositReleased(order, now)) return false;
  return true;
}

export function effectiveStatus(order: Preorder, now: Date): PreorderStatus | 'released' {
  if (isDepositReleased(order, now)) return 'released';
  return order.status;
}

export interface DayLoad {
  dayKey: string;
  ovenUsed: number;
  decorUsed: number;
  packUsed: number;
  totalUsed: number;
  activeOrders: Preorder[];
  releasedOrders: Preorder[];
  waitlistOrders: Preorder[];
  pickupsByHour: Map<number, number>;
}

/** Aggregate stage loads for a given pickup day. */
export function computeDayLoad(
  dk: string,
  orders: Preorder[],
  linesByOrder: Map<string, PreorderLine[]>,
  menuById: Map<string, MenuItem>,
  now: Date,
): DayLoad {
  let ovenUsed = 0;
  let decorUsed = 0;
  let packUsed = 0;
  const activeOrders: Preorder[] = [];
  const releasedOrders: Preorder[] = [];
  const waitlistOrders: Preorder[] = [];
  const pickupsByHour = new Map<number, number>();

  for (const o of orders) {
    if (dayKey(o.pickupAt) !== dk) continue;
    if (isDepositReleased(o, now)) {
      releasedOrders.push(o);
      continue;
    }
    if (o.status === 'waitlist') {
      waitlistOrders.push(o);
      continue;
    }
    if (o.status === 'cancelled') continue;

    activeOrders.push(o);
    const wc = workContent(linesByOrder.get(o.id) ?? [], menuById);
    ovenUsed += wc.ovenMin;
    decorUsed += wc.decorMin;
    packUsed += wc.packMin;
    const hr = new Date(o.pickupAt).getHours();
    pickupsByHour.set(hr, (pickupsByHour.get(hr) ?? 0) + 1);
  }

  return {
    dayKey: dk,
    ovenUsed,
    decorUsed,
    packUsed,
    totalUsed: ovenUsed + decorUsed + packUsed,
    activeOrders: activeOrders.sort((a, b) => new Date(a.pickupAt).getTime() - new Date(b.pickupAt).getTime()),
    releasedOrders,
    waitlistOrders: waitlistOrders.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    pickupsByHour,
  };
}

export interface BackwardChain {
  pickupAt: Date;
  packStart: Date;
  setStart: Date;
  decorStart: Date;
  coolStart: Date;
  bakeStart: Date;
  restStart: Date;
  totalLeadMin: number;
}

/**
 * Rule 2: Backward chain from pickup through pack -> set -> decor -> cool -> bake -> rest.
 */
export function backwardChain(pickupAt: Date, wc: WorkContent): BackwardChain {
  const pMs = pickupAt.getTime();
  const packStart = new Date(pMs - wc.packMin * 60_000);
  const setStart = new Date(packStart.getTime() - wc.maxSetH * 3_600_000);
  const decorStart = new Date(setStart.getTime() - wc.decorMin * 60_000);
  const coolStart = new Date(decorStart.getTime() - wc.maxCoolMin * 60_000);
  const bakeStart = new Date(coolStart.getTime() - wc.ovenMin * 60_000);
  const restStart = new Date(bakeStart.getTime() - wc.maxRestH * 3_600_000);
  const totalLeadMin = Math.round((pMs - restStart.getTime()) / 60_000);
  return { pickupAt, packStart, setStart, decorStart, coolStart, bakeStart, restStart, totalLeadMin };
}

export interface SlotCheck {
  dayKey: string;
  pickupAt: Date;
  available: boolean;
  reason: string | null;
  chain: BackwardChain;
}

/**
 * Rule 2 & 3: Check whether a specific pickup slot is feasible against lead time,
 * cutoff, open day, stage capacities, and pickups-per-hour.
 */
export function checkSlot(
  pickupAt: Date,
  lines: Pick<PreorderLine, 'menuItemId' | 'dozens'>[],
  menuById: Map<string, MenuItem>,
  capacities: DayCapacity[],
  orders: Preorder[],
  linesByOrder: Map<string, PreorderLine[]>,
  now: Date,
  bakerOverride = false,
): SlotCheck {
  const dk = dayKey(pickupAt);
  const wc = workContent(lines, menuById);
  const chain = backwardChain(pickupAt, wc);
  const capByDay = new Map(capacities.map((c) => [dayKey(c.day), c]));
  const cap = capByDay.get(dk);

  if (!cap || !cap.open) {
    return { dayKey: dk, pickupAt, available: false, reason: 'Bakery is closed on this day.', chain };
  }

  // Cutoff check (Rule 3)
  if (!bakerOverride) {
    const cutoffMs = pickupAt.getTime() - CUTOFF_DAYS * 86_400_000;
    if (now.getTime() > cutoffMs) {
      return {
        dayKey: dk,
        pickupAt,
        available: false,
        reason: `Past ${CUTOFF_DAYS}-day pre-order cutoff.`,
        chain,
      };
    }
  }

  // Lead-time check (Rule 2): earliest stage must be >= now + MIN_LEAD_H
  const minStartMs = now.getTime() + MIN_LEAD_H * 3_600_000;
  if (chain.restStart.getTime() < minStartMs) {
    return {
      dayKey: dk,
      pickupAt,
      available: false,
      reason: `Needs ${Math.ceil(chain.totalLeadMin / 60)}h lead time (starts before now + ${MIN_LEAD_H}h).`,
      chain,
    };
  }

  const load = computeDayLoad(dk, orders, linesByOrder, menuById, now);
  if (load.ovenUsed + wc.ovenMin > cap.ovenMin) {
    return {
      dayKey: dk,
      pickupAt,
      available: false,
      reason: `Oven capacity full (${load.ovenUsed + wc.ovenMin}/${cap.ovenMin} min).`,
      chain,
    };
  }
  if (load.decorUsed + wc.decorMin > cap.decorMin) {
    return {
      dayKey: dk,
      pickupAt,
      available: false,
      reason: `Decorating capacity full (${load.decorUsed + wc.decorMin}/${cap.decorMin} min).`,
      chain,
    };
  }
  if (load.packUsed + wc.packMin > cap.packMin) {
    return {
      dayKey: dk,
      pickupAt,
      available: false,
      reason: `Packing capacity full (${load.packUsed + wc.packMin}/${cap.packMin} min).`,
      chain,
    };
  }

  const hr = pickupAt.getHours();
  const hrCount = load.pickupsByHour.get(hr) ?? 0;
  if (hrCount >= cap.pickupsPerHour) {
    return {
      dayKey: dk,
      pickupAt,
      available: false,
      reason: `Pickup hour ${hr}:00 is at cap (${cap.pickupsPerHour}/hr).`,
      chain,
    };
  }

  return { dayKey: dk, pickupAt, available: true, reason: null, chain };
}

/** Rule 2: Compute availability across all candidate slots on the given capacity days. */
export function slotAvailability(
  lines: Pick<PreorderLine, 'menuItemId' | 'dozens'>[],
  menuById: Map<string, MenuItem>,
  capacities: DayCapacity[],
  orders: Preorder[],
  linesByOrder: Map<string, PreorderLine[]>,
  now: Date,
  bakerOverride = false,
): SlotCheck[] {
  const sortedCaps = [...capacities].sort((a, b) => new Date(a.day).getTime() - new Date(b.day).getTime());
  const slots: SlotCheck[] = [];

  for (const cap of sortedCaps) {
    const base = new Date(cap.day);
    for (const hr of PICKUP_HOURS) {
      const dt = new Date(base);
      dt.setHours(hr, 0, 0, 0);
      slots.push(checkSlot(dt, lines, menuById, capacities, orders, linesByOrder, now, bakerOverride));
    }
  }
  return slots;
}

/**
 * Rule 2: Pure earliestPickup — returns the earliest feasible pickup Date honouring every lead time
 * (rest, bake, cool, decorate, set, pack) and MIN_LEAD_H, plus capacity if capacities are provided.
 */
export function earliestPickup(
  lines: Pick<PreorderLine, 'menuItemId' | 'dozens'>[],
  menuById: Map<string, MenuItem>,
  now: Date,
  capacities?: DayCapacity[],
  orders: Preorder[] = [],
  linesByOrder: Map<string, PreorderLine[]> = new Map(),
  bakerOverride = true,
): Date | null {
  const wc = workContent(lines, menuById);
  const rawLeadMin =
    MIN_LEAD_H * 60 +
    wc.maxRestH * 60 +
    wc.ovenMin +
    wc.maxCoolMin +
    wc.decorMin +
    wc.maxSetH * 60 +
    wc.packMin;

  if (!capacities || capacities.length === 0) {
    return new Date(now.getTime() + rawLeadMin * 60_000);
  }

  const slots = slotAvailability(lines, menuById, capacities, orders, linesByOrder, now, bakerOverride);
  const first = slots.find((s) => s.available);
  return first ? first.pickupAt : null;
}

/**
 * Rule 4: FIFO over waitlisted orders — returns the first waitlisted order that now fits
 * after capacity is freed.
 */
export function findPromotableWaitlistOrder(
  orders: Preorder[],
  linesByOrder: Map<string, PreorderLine[]>,
  menuById: Map<string, MenuItem>,
  capacities: DayCapacity[],
  now: Date,
): Preorder | null {
  const waitlisted = orders
    .filter((o) => o.status === 'waitlist')
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  for (const w of waitlisted) {
    const lines = linesByOrder.get(w.id) ?? [];
    const check = checkSlot(
      new Date(w.pickupAt),
      lines,
      menuById,
      capacities,
      orders,
      linesByOrder,
      now,
      true, // Waitlist promotion honours original requested date
    );
    if (check.available) return w;
  }
  return null;
}
