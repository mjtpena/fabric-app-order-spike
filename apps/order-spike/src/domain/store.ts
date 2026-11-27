import { PermissionError, RuleError, type DataStore } from '@x10/shared/data';
import type { Person } from '@x10/shared/identity';

import type { DayCapacity, MenuItem, Preorder, PreorderLine, PreorderStatus, Schema } from '../model';
import { DEFAULT_BAKER_SUB } from './config';
import { checkSlot, depositForTotal, findPromotableWaitlistOrder, workContent } from './rules';

export interface Snapshot {
  menu: MenuItem[];
  capacities: DayCapacity[];
  orders: Preorder[];
  lines: PreorderLine[];
}

export async function loadSnapshot(store: DataStore<Schema>): Promise<Snapshot> {
  const [menu, capacities, orders, lines] = await Promise.all([
    store.repo('MenuItem').list(),
    store.repo('DayCapacity').list(),
    store.repo('Preorder').list(),
    store.repo('PreorderLine').list(),
  ]);
  return { menu, capacities, orders, lines };
}

export function groupLinesByOrder(lines: PreorderLine[]): Map<string, PreorderLine[]> {
  const map = new Map<string, PreorderLine[]>();
  for (const l of lines) {
    const arr = map.get(l.preorderId) ?? [];
    arr.push(l);
    map.set(l.preorderId, arr);
  }
  return map;
}

export interface PlacePreorderInput {
  pickupAt: string;
  items: { menuItemId: string; dozens: number }[];
  note: string | null;
  joinWaitlistIfFull?: boolean;
}

export async function placePreorder(
  store: DataStore<Schema>,
  user: Person,
  input: PlacePreorderInput,
  now: Date = new Date(),
): Promise<Preorder> {
  const validItems = input.items.filter((i) => i.dozens > 0);
  if (validItems.length === 0) throw new RuleError('Select at least one dozen from the menu.');

  const snap = await loadSnapshot(store);
  const menuById = new Map(snap.menu.map((m) => [m.id, m]));
  const linesByOrder = groupLinesByOrder(snap.lines);
  const wc = workContent(validItems, menuById);

  const check = checkSlot(
    new Date(input.pickupAt),
    validItems,
    menuById,
    snap.capacities,
    snap.orders,
    linesByOrder,
    now,
    !!user.isAdmin,
  );

  if (!check.available && !input.joinWaitlistIfFull) {
    throw new RuleError(check.reason ?? 'Selected pickup slot is not available.');
  }

  const orderId = crypto.randomUUID();
  const status: PreorderStatus = check.available ? 'confirmed' : 'waitlist';
  const order = await store.repo('Preorder').create({
    id: orderId,
    customerSub: user.sub,
    customerName: user.displayName,
    bakerSub: DEFAULT_BAKER_SUB,
    pickupAt: input.pickupAt,
    status,
    depositDue: depositForTotal(wc.totalPrice),
    depositPaid: false,
    confirmedAt: status === 'confirmed' ? now.toISOString() : null,
    total: wc.totalPrice,
    note: input.note?.trim() ? input.note.trim() : null,
    createdAt: now.toISOString(),
  });

  for (const it of validItems) {
    await store.repo('PreorderLine').create({
      id: crypto.randomUUID(),
      preorderId: orderId,
      menuItemId: it.menuItemId,
      dozens: it.dozens,
      customerSub: user.sub,
      bakerSub: DEFAULT_BAKER_SUB,
    });
  }

  return order;
}

export async function markDepositPaid(
  store: DataStore<Schema>,
  user: Person,
  orderId: string,
): Promise<Preorder> {
  if (!user.isAdmin) throw new PermissionError('Only the baker can record deposit payments.');
  return store.repo('Preorder').update(orderId, { depositPaid: true });
}

export async function updateOrderStatus(
  store: DataStore<Schema>,
  user: Person,
  orderId: string,
  status: PreorderStatus,
  now: Date = new Date(),
): Promise<Preorder> {
  if (!user.isAdmin) throw new PermissionError('Only the baker can advance order status.');
  const patch: Partial<Preorder> = { status };
  if (status === 'confirmed') patch.confirmedAt = now.toISOString();
  return store.repo('Preorder').update(orderId, patch);
}

/** Rule 4: Cancel an order and automatically promote the first waitlisted order that now fits. */
export async function cancelOrderAndPromote(
  store: DataStore<Schema>,
  user: Person,
  orderId: string,
  now: Date = new Date(),
): Promise<{ cancelled: Preorder; promoted: Preorder | null }> {
  const existing = await store.repo('Preorder').get(orderId);
  if (!existing) throw new RuleError('Order not found.');
  if (!user.isAdmin && (existing.customerSub !== user.sub || existing.status !== 'requested')) {
    throw new PermissionError('Customers can only cancel requested orders; contact the baker.');
  }

  const cancelled = await store.repo('Preorder').update(orderId, { status: 'cancelled' });

  const snap = await loadSnapshot(store);
  const menuById = new Map(snap.menu.map((m) => [m.id, m]));
  const linesByOrder = groupLinesByOrder(snap.lines);
  const candidate = findPromotableWaitlistOrder(snap.orders, linesByOrder, menuById, snap.capacities, now);

  let promoted: Preorder | null = null;
  if (candidate) {
    promoted = await store.repo('Preorder').update(candidate.id, {
      status: 'confirmed',
      confirmedAt: now.toISOString(),
    });
  }

  return { cancelled, promoted };
}
