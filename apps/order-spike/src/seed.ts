import type { DataStore } from '@x10/shared/data';
import type { SeedContext } from '@x10/shared/runtime';

import { DEFAULT_BAKER_SUB, DEPOSIT_PCT } from './domain/config';
import { workContent } from './domain/rules';
import type { DayCapacity, MenuItem, Preorder, PreorderLine, PreorderStatus, Schema } from './model';

function addDays(base: Date, days: number, hour = 12): Date {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d;
}

const CUSTOMER_NAMES = [
  'Nora Vale',
  'Owen Brooks',
  'Priya Nair',
  'Clara Lind',
  'Marcus Bell',
  'Hana Sato',
  'David Okafor',
  'Elena Rossi',
  'Sam Taylor',
  'Tessa Finch',
];

export async function seed(store: DataStore<Schema>, ctx: SeedContext): Promise<void> {
  const now = ctx.now;
  const bakerSub = DEFAULT_BAKER_SUB;

  const menu: MenuItem[] = [
    {
      id: 'm-snowflake',
      name: 'Royal Iced Snowflakes',
      unitLabel: 'dozen',
      price: 48,
      batchDozens: 2,
      bakeMin: 28,
      restHours: 12,
      coolMin: 40,
      decorMinPerDozen: 32,
      setHours: 8,
      packMinPerDozen: 10,
      active: true,
    },
    {
      id: 'm-ginger',
      name: 'Spiced Gingerbread Stars',
      unitLabel: 'dozen',
      price: 42,
      batchDozens: 3,
      bakeMin: 24,
      restHours: 10,
      coolMin: 35,
      decorMinPerDozen: 24,
      setHours: 6,
      packMinPerDozen: 8,
      active: true,
    },
    {
      id: 'm-stollen',
      name: 'Marzipan Stollen Bites',
      unitLabel: 'dozen',
      price: 54,
      batchDozens: 2,
      bakeMin: 36,
      restHours: 14,
      coolMin: 50,
      decorMinPerDozen: 12,
      setHours: 2,
      packMinPerDozen: 10,
      active: true,
    },
    {
      id: 'm-linzer',
      name: 'Cranberry Linzer Hearts',
      unitLabel: 'dozen',
      price: 44,
      batchDozens: 2,
      bakeMin: 22,
      restHours: 8,
      coolMin: 30,
      decorMinPerDozen: 18,
      setHours: 3,
      packMinPerDozen: 9,
      active: true,
    },
    {
      id: 'm-cardamom',
      name: 'Cardamom Sugar Knots',
      unitLabel: 'dozen',
      price: 38,
      batchDozens: 3,
      bakeMin: 26,
      restHours: 6,
      coolMin: 30,
      decorMinPerDozen: 8,
      setHours: 1,
      packMinPerDozen: 7,
      active: true,
    },
    {
      id: 'm-shortbread',
      name: 'Brown Butter Shortbread',
      unitLabel: 'dozen',
      price: 36,
      batchDozens: 3,
      bakeMin: 25,
      restHours: 4,
      coolMin: 30,
      decorMinPerDozen: 10,
      setHours: 2,
      packMinPerDozen: 8,
      active: true,
    },
    {
      id: 'm-meringue',
      name: 'Peppermint Meringue Wreaths',
      unitLabel: 'dozen',
      price: 40,
      batchDozens: 2,
      bakeMin: 45,
      restHours: 2,
      coolMin: 60,
      decorMinPerDozen: 16,
      setHours: 4,
      packMinPerDozen: 12,
      active: true,
    },
    {
      id: 'm-truffle',
      name: 'Orange Peel Cocoa Sablés',
      unitLabel: 'dozen',
      price: 46,
      batchDozens: 2,
      bakeMin: 20,
      restHours: 8,
      coolMin: 30,
      decorMinPerDozen: 14,
      setHours: 3,
      packMinPerDozen: 9,
      active: true,
    },
  ];

  const menuById = new Map(menu.map((m) => [m.id, m]));

  // 10 open days from ctx.now
  const capacities: DayCapacity[] = Array.from({ length: 10 }, (_, i) => ({
    id: `cap-day-${i + 1}`,
    day: addDays(now, i + 1, 0).toISOString(),
    ovenMin: 240,
    decorMin: i === 3 ? 200 : 240, // Day 4 tuned so its orders hit 96% decorating capacity (192/200)
    packMin: 150,
    pickupsPerHour: 4,
    open: true,
  }));

  const orders: Preorder[] = [];
  const lines: PreorderLine[] = [];

  function addOrder(
    idx: number,
    dayOffset: number,
    hour: number,
    status: PreorderStatus,
    itemId: string,
    dozens: number,
    opts: { depositPaid?: boolean; confirmedHoursAgo?: number; customerSub?: string; note?: string } = {},
  ) {
    const id = `ord-${String(idx).padStart(2, '0')}`;
    const customerSub = opts.customerSub ?? (idx % 4 === 0 ? 'demo-customer' : `cust-${(idx % 9) + 1}`);
    const customerName = customerSub === 'demo-customer' ? 'Sam Taylor' : CUSTOMER_NAMES[idx % CUSTOMER_NAMES.length]!;
    const line: PreorderLine = {
      id: `line-${String(idx).padStart(2, '0')}`,
      preorderId: id,
      menuItemId: itemId,
      dozens,
      customerSub,
      bakerSub,
    };
    const wc = workContent([line], menuById);
    const confirmedAt =
      opts.confirmedHoursAgo !== undefined
        ? new Date(now.getTime() - opts.confirmedHoursAgo * 3_600_000).toISOString()
        : status === 'confirmed' || status === 'in-progress' || status === 'ready' || status === 'collected'
          ? new Date(now.getTime() - 10 * 3_600_000).toISOString()
          : null;

    orders.push({
      id,
      customerSub,
      customerName,
      bakerSub,
      pickupAt: addDays(now, dayOffset, hour).toISOString(),
      status,
      depositDue: Number((wc.totalPrice * DEPOSIT_PCT).toFixed(2)),
      depositPaid: opts.depositPaid ?? (status !== 'waitlist' && status !== 'requested'),
      confirmedAt,
      total: wc.totalPrice,
      note: opts.note ?? null,
      createdAt: new Date(now.getTime() - (48 - idx) * 3_600_000).toISOString(),
    });
    lines.push(line);
  }

  // 30 orders across 10 days
  // Day 1 (tomorrow): ready / collected / in-progress
  addOrder(1, 1, 10, 'collected', 'm-cardamom', 2);
  addOrder(2, 1, 12, 'ready', 'm-ginger', 2);
  addOrder(3, 1, 14, 'ready', 'm-shortbread', 2);
  addOrder(4, 1, 16, 'in-progress', 'm-linzer', 2, { customerSub: 'demo-customer' });

  // Day 2: in-progress & confirmed
  addOrder(5, 2, 10, 'in-progress', 'm-stollen', 2);
  addOrder(6, 2, 12, 'confirmed', 'm-snowflake', 2);
  addOrder(7, 2, 14, 'confirmed', 'm-truffle', 2);

  // Day 3: confirmed + 1 awaiting deposit (due soon: 20h ago)
  addOrder(8, 3, 10, 'confirmed', 'm-ginger', 2);
  addOrder(9, 3, 12, 'confirmed', 'm-meringue', 2);
  addOrder(10, 3, 14, 'confirmed', 'm-linzer', 2, { depositPaid: false, confirmedHoursAgo: 20, note: 'Awaiting e-transfer' });

  // Day 4: 96% decorating capacity (192 / 200 min = 6 dozens of m-snowflake @ 32 min/doz)
  addOrder(11, 4, 10, 'confirmed', 'm-snowflake', 2);
  addOrder(12, 4, 12, 'confirmed', 'm-snowflake', 2, { customerSub: 'demo-customer' });
  addOrder(13, 4, 14, 'confirmed', 'm-snowflake', 2);
  // Plus 1 cancelled order on Day 4 that freed a slot & 1 waitlisted order
  addOrder(14, 4, 16, 'cancelled', 'm-cardamom', 1, { note: 'Customer rescheduled' });
  addOrder(15, 4, 16, 'waitlist', 'm-cardamom', 1, { depositPaid: false, note: 'Fits after cancellation' });

  // Day 5: confirmed + 1 deposit expired > 24h (released capacity pale stub!) + 1 waitlist
  addOrder(16, 5, 10, 'confirmed', 'm-stollen', 2);
  addOrder(17, 5, 12, 'confirmed', 'm-ginger', 3);
  addOrder(18, 5, 14, 'confirmed', 'm-snowflake', 2, { depositPaid: false, confirmedHoursAgo: 28, note: 'Unpaid >24h' });
  addOrder(19, 5, 16, 'waitlist', 'm-linzer', 2, { depositPaid: false });

  // Day 6: confirmed + 1 awaiting deposit (due soon) + 1 waitlist
  addOrder(20, 6, 10, 'confirmed', 'm-truffle', 2, { customerSub: 'demo-customer' });
  addOrder(21, 6, 12, 'confirmed', 'm-shortbread', 3);
  addOrder(22, 6, 14, 'confirmed', 'm-snowflake', 2, { depositPaid: false, confirmedHoursAgo: 18 });
  addOrder(23, 6, 16, 'waitlist', 'm-ginger', 2, { depositPaid: false });

  // Days 7–10: open capacity with confirmed orders
  addOrder(24, 7, 10, 'confirmed', 'm-meringue', 2);
  addOrder(25, 7, 14, 'confirmed', 'm-linzer', 2);
  addOrder(26, 8, 12, 'confirmed', 'm-stollen', 2, { customerSub: 'demo-customer' });
  addOrder(27, 8, 16, 'confirmed', 'm-cardamom', 2);
  addOrder(28, 9, 10, 'confirmed', 'm-shortbread', 2);
  addOrder(29, 9, 14, 'confirmed', 'm-truffle', 2);
  addOrder(30, 10, 12, 'confirmed', 'm-snowflake', 2);

  for (const m of menu) await store.repo('MenuItem').create(m);
  for (const c of capacities) await store.repo('DayCapacity').create(c);
  for (const o of orders) await store.repo('Preorder').create(o);
  for (const l of lines) await store.repo('PreorderLine').create(l);
}
