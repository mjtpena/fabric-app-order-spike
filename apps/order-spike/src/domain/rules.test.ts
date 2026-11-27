import { describe, expect, it } from 'vitest';

import type { DayCapacity, MenuItem, Preorder, PreorderLine } from '../model';
import { DEPOSIT_DUE_H, MIN_LEAD_H } from './config';
import {
  checkSlot,
  computeDayLoad,
  earliestPickup,
  findPromotableWaitlistOrder,
  isDepositReleased,
  workContent,
} from './rules';

const NOW = new Date('2026-12-10T08:00:00');

const ROYAL_COOKIE: MenuItem = {
  id: 'm-royal',
  name: 'Royal Iced Snowflakes',
  unitLabel: 'dozen',
  price: 48,
  batchDozens: 2,
  bakeMin: 30,
  restHours: 12,
  coolMin: 45,
  decorMinPerDozen: 30,
  setHours: 8,
  packMinPerDozen: 10,
  active: true,
};

function mkCap(dayIso: string, over: Partial<DayCapacity> = {}): DayCapacity {
  return {
    id: `cap-${dayIso}`,
    day: dayIso,
    ovenMin: 180,
    decorMin: 240,
    packMin: 120,
    pickupsPerHour: 4,
    open: true,
    ...over,
  };
}

function mkOrder(over: Partial<Preorder> = {}): Preorder {
  return {
    id: 'ord-1',
    customerSub: 'cust-1',
    customerName: 'Nora Vale',
    bakerSub: 'demo-admin',
    pickupAt: '2026-12-15T12:00:00',
    status: 'confirmed',
    depositDue: 28.8,
    depositPaid: true,
    confirmedAt: '2026-12-10T06:00:00',
    total: 96,
    note: null,
    createdAt: '2026-12-10T06:00:00',
    ...over,
  };
}

describe('Order Spike domain rules', () => {
  it('AC1: earliestPickup honours every lead time in the chain for a hand-worked example', () => {
    // 3 dozens of ROYAL_COOKIE:
    // batches = ceil(3/2) = 2 -> ovenMin = 60
    // decorMin = 3 * 30 = 90
    // packMin = 3 * 10 = 30
    // rest = 12h (720m), cool = 45m, set = 8h (480m), MIN_LEAD_H = 6h (360m)
    // Total = 360 + 720 + 60 + 45 + 90 + 480 + 30 = 1785 min = 29h 45m
    const lines = [{ menuItemId: 'm-royal', dozens: 3 }];
    const menuById = new Map([[ROYAL_COOKIE.id, ROYAL_COOKIE]]);
    const wc = workContent(lines, menuById);
    expect(wc.ovenMin).toBe(60);
    expect(wc.decorMin).toBe(90);
    expect(wc.packMin).toBe(30);

    const earliest = earliestPickup(lines, menuById, NOW);
    expect(earliest).not.toBeNull();
    const expectedMs = NOW.getTime() + (MIN_LEAD_H * 60 + 720 + 60 + 45 + 90 + 480 + 30) * 60_000;
    expect(earliest!.getTime()).toBe(expectedMs);
  });

  it('AC2: a slot needing more oven minutes than remain on the day is not offered', () => {
    const cap = mkCap('2026-12-15T00:00:00', { ovenMin: 60 });
    const existing = mkOrder({ id: 'o1', pickupAt: '2026-12-15T10:00:00' });
    const linesByOrder = new Map<string, PreorderLine[]>([
      ['o1', [{ id: 'l1', preorderId: 'o1', menuItemId: 'm-royal', dozens: 3, customerSub: 'c', bakerSub: 'b' }]],
    ]);
    // o1 uses 60 oven min -> 0 remaining; new order needs 30 oven min
    const check = checkSlot(
      new Date('2026-12-15T14:00:00'),
      [{ menuItemId: 'm-royal', dozens: 2 }],
      new Map([[ROYAL_COOKIE.id, ROYAL_COOKIE]]),
      [cap],
      [existing],
      linesByOrder,
      NOW,
    );
    expect(check.available).toBe(false);
    expect(check.reason).toMatch(/oven capacity/i);
  });

  it('AC3: a cancellation promotes the first waitlisted order that fits (FIFO)', () => {
    const cap = mkCap('2026-12-15T00:00:00', { ovenMin: 60 });
    const menuById = new Map([[ROYAL_COOKIE.id, ROYAL_COOKIE]]);
    const cancelled = mkOrder({ id: 'o-cancel', status: 'cancelled' });
    // First waitlisted wants 5 dozens (90 oven min -> too big!)
    const wTooBig = mkOrder({
      id: 'w-1',
      status: 'waitlist',
      createdAt: '2026-12-10T07:00:00',
    });
    // Second waitlisted wants 2 dozens (30 oven min -> fits!)
    const wFits = mkOrder({
      id: 'w-2',
      status: 'waitlist',
      createdAt: '2026-12-10T07:30:00',
    });
    const linesByOrder = new Map<string, PreorderLine[]>([
      ['w-1', [{ id: 'lw1', preorderId: 'w-1', menuItemId: 'm-royal', dozens: 5, customerSub: 'c', bakerSub: 'b' }]],
      ['w-2', [{ id: 'lw2', preorderId: 'w-2', menuItemId: 'm-royal', dozens: 2, customerSub: 'c', bakerSub: 'b' }]],
    ]);

    const promoted = findPromotableWaitlistOrder([cancelled, wTooBig, wFits], linesByOrder, menuById, [cap], NOW);
    expect(promoted?.id).toBe('w-2');
  });

  it('AC4: a deposit unpaid after 24 hours releases capacity', () => {
    const unpaidOld = mkOrder({
      id: 'o-old',
      depositPaid: false,
      confirmedAt: new Date(NOW.getTime() - (DEPOSIT_DUE_H + 1) * 3_600_000).toISOString(),
    });
    expect(isDepositReleased(unpaidOld, NOW)).toBe(true);

    const load = computeDayLoad(
      '2026-12-15',
      [unpaidOld],
      new Map([['o-old', [{ id: 'l', preorderId: 'o-old', menuItemId: 'm-royal', dozens: 2, customerSub: 'c', bakerSub: 'b' }]]]),
      new Map([[ROYAL_COOKIE.id, ROYAL_COOKIE]]),
      NOW,
    );
    expect(load.ovenUsed).toBe(0);
    expect(load.releasedOrders).toHaveLength(1);
  });
});
