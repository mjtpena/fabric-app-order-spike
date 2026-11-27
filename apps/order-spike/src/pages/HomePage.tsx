import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useAsync, usePolling } from '@x10/shared/lib';
import { useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  DataState,
  FloatingPanel,
  Legend,
  LensBar,
  StagePage,
  Table,
  TableWrap,
  Td,
  Th,
  TodayPanel,
  Tr,
  ViewAsSwitch,
  ViewToggle,
  type StageView,
  type TodayItem,
} from '@x10/shared/ui';

import { OrderSpikeSvg, type SpikeLens, type SpikeRole } from '../components/OrderSpikeSvg';
import {
  computeDayLoad,
  dayKey,
  effectiveStatus,
  findPromotableWaitlistOrder,
  formatDayShort,
  formatTimeShort,
  isDepositReleased,
  workContent,
} from '../domain/rules';
import { groupLinesByOrder, loadSnapshot } from '../domain/store';
import type { Schema } from '../model';

const LENSES: { value: SpikeLens; label: string; swatch: string }[] = [
  { value: 'oven', label: 'Oven load', swatch: 'var(--accent-9)' },
  { value: 'decor', label: 'Decorating load', swatch: '#d97706' },
  { value: 'pack', label: 'Packing load', swatch: '#38bdf8' },
  { value: 'status', label: 'Status', swatch: '#16a34a' },
  { value: 'value', label: 'Value', swatch: '#a855f7' },
];

const ROLES: { value: SpikeRole; label: string }[] = [
  { value: 'baker', label: 'Baker' },
  { value: 'customer', label: 'Customer' },
];

export function HomePage() {
  const { store, me } = useApp<Schema>();
  const navigate = useNavigate();

  const [view, setView] = useState<StageView>('stage');
  const [lens, setLens] = useState<SpikeLens>('decor');
  const [role, setRole] = useState<SpikeRole>(() => (me.isAdmin ? 'baker' : 'customer'));
  const [focusedId, setFocusedId] = useState<string | null>(null);

  const load = useCallback(() => loadSnapshot(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  const now = useMemo(() => new Date(), [state.data]);
  const snap = state.data;

  const menuById = useMemo(() => new Map((snap?.menu ?? []).map((m) => [m.id, m])), [snap]);
  const linesByOrder = useMemo(() => groupLinesByOrder(snap?.lines ?? []), [snap]);

  const todayItems = useMemo<TodayItem[]>(() => {
    if (!snap) return [];
    const items: TodayItem[] = [];

    // 1. Deposits due soon (confirmed, unpaid, not yet released)
    const dueSoon = snap.orders.filter(
      (o) => o.status === 'confirmed' && !o.depositPaid && !isDepositReleased(o, now),
    );
    for (const o of dueSoon.slice(0, 2)) {
      items.push({
        id: o.id,
        title: `Deposit due: ${o.customerName}`,
        meta: `$${o.depositDue.toFixed(2)} · pickup ${formatDayShort(o.pickupAt)}`,
        severity: 'warn',
      });
    }

    // 2. Tomorrow's load against capacity
    const sortedCaps = [...snap.capacities].sort((a, b) => new Date(a.day).getTime() - new Date(b.day).getTime());
    const tomorrow = sortedCaps[0];
    if (tomorrow) {
      const ld = computeDayLoad(dayKey(tomorrow.day), snap.orders, linesByOrder, menuById, now);
      items.push({
        id: 'go-bake-plan',
        title: `Tomorrow: ${ld.ovenUsed}/${tomorrow.ovenMin}m oven`,
        meta: `${ld.decorUsed}/${tomorrow.decorMin}m decor · ${ld.activeOrders.length} tickets`,
        severity: ld.decorUsed / tomorrow.decorMin >= 0.9 ? 'bad' : 'ok',
      });
    }

    // 3. Waitlist order that now fits
    const promotable = findPromotableWaitlistOrder(snap.orders, linesByOrder, menuById, snap.capacities, now);
    if (promotable) {
      items.push({
        id: 'go-waitlist',
        title: `Waitlist fits: ${promotable.customerName}`,
        meta: `${formatDayShort(promotable.pickupAt)} · ready to promote`,
        severity: 'ok',
      });
    }

    // 4. Peak decorating day warning
    const peak = sortedCaps.find((c) => {
      const ld = computeDayLoad(dayKey(c.day), snap.orders, linesByOrder, menuById, now);
      return ld.decorUsed / c.decorMin >= 0.9;
    });
    if (peak) {
      const ld = computeDayLoad(dayKey(peak.day), snap.orders, linesByOrder, menuById, now);
      items.push({
        id: 'go-peak',
        title: `${formatDayShort(peak.day)} at ${Math.round((ld.decorUsed / peak.decorMin) * 100)}% decor`,
        meta: `${ld.decorUsed}/${peak.decorMin} min decorating`,
        severity: 'bad',
      });
    }

    return items.slice(0, 5);
  }, [snap, linesByOrder, menuById, now]);

  const focusedOrder = useMemo(
    () => (snap && focusedId ? snap.orders.find((o) => o.id === focusedId) ?? null : null),
    [snap, focusedId],
  );

  const handleTodaySelect = (item: TodayItem) => {
    if (item.id === 'go-bake-plan' || item.id === 'go-peak') {
      navigate('/bake-plan');
      return;
    }
    if (item.id === 'go-waitlist') {
      navigate('/waitlist');
      return;
    }
    setFocusedId(item.id);
  };

  const legendItems = [
    { label: 'Ticket height = stage minutes', swatch: 'var(--accent-9)' },
    { label: 'Deposit due (24h window)', swatch: '#d97706' },
    { label: 'Pale stub = released capacity', swatch: 'var(--fg-muted)' },
    { label: 'Dashed line = 100% day cap', swatch: '#eab308' },
  ];

  return (
    <DataState state={state}>
      {(data) => (
        <StagePage
          label="Bakery order spikes"
          view={view}
          title="The order spike"
          meta={`${data.orders.length} pre-orders · ${data.capacities.length} open days`}
          breadcrumb={[{ label: 'Pass-through counter', onClick: () => setFocusedId(null) }]}
          topRight={
            <ViewToggle value={view} onChange={setView} stageLabel="Spikes" glass={view === 'stage'} />
          }
          lenses={<LensBar lenses={LENSES} value={lens} onChange={setLens} />}
          legend={<Legend title="Ticket key" items={legendItems} collapsible />}
          bottomRight={<ViewAsSwitch options={ROLES} value={role} onChange={setRole} />}
          side={
            <TodayPanel
              bare
              items={todayItems}
              activeId={focusedId ?? undefined}
              onSelect={handleTodaySelect}
            />
          }
          sideCount={todayItems.length}
          stage={
            <div className="relative h-full w-full">
              <div className="h-full w-full lg:w-[calc(100%-var(--side-w,0px))]">
                <OrderSpikeSvg
                  capacities={data.capacities}
                  orders={data.orders}
                  linesByOrder={linesByOrder}
                  menuById={menuById}
                  now={now}
                  lens={lens}
                  role={role}
                  focusedId={focusedId}
                  onSelect={setFocusedId}
                />
              </div>

              {focusedOrder && (
                <FloatingPanel className="bottom-16 right-4 z-20 max-w-xs p-3 lg:right-[calc(var(--side-w,0px)+1rem)]">
                  <div className="text-sm font-semibold text-fg">{focusedOrder.customerName}</div>
                  <div className="mt-0.5 text-xs text-muted">
                    Pickup {formatDayShort(focusedOrder.pickupAt)} at {formatTimeShort(focusedOrder.pickupAt)}
                  </div>
                  <div className="mt-1 font-mono text-xs text-accent-11">
                    ${focusedOrder.total.toFixed(2)} · {effectiveStatus(focusedOrder, now)}
                    {!focusedOrder.depositPaid ? ` · $${focusedOrder.depositDue.toFixed(2)} deposit due` : ''}
                  </div>
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" onClick={() => navigate('/bake-plan')}>
                      Open Bake Plan
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setFocusedId(null)}>
                      Close
                    </Button>
                  </div>
                </FloatingPanel>
              )}
            </div>
          }
          list={
            <div className="mx-auto max-w-6xl p-4 sm:p-6">
              <h2 className="mb-3 text-base font-semibold text-fg">All pre-orders</h2>
              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Customer</Th>
                      <Th>Pickup</Th>
                      <Th numeric>Oven</Th>
                      <Th numeric>Decor</Th>
                      <Th numeric>Pack</Th>
                      <Th numeric>Total</Th>
                      <Th>Status</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {data.orders.map((o) => {
                      const wc = workContent(linesByOrder.get(o.id) ?? [], menuById);
                      const st = effectiveStatus(o, now);
                      return (
                        <Tr key={o.id}>
                          <Td className="font-medium text-fg">{o.customerName}</Td>
                          <Td className="font-mono text-xs">
                            {formatDayShort(o.pickupAt)} {formatTimeShort(o.pickupAt)}
                          </Td>
                          <Td numeric>{wc.ovenMin}m</Td>
                          <Td numeric>{wc.decorMin}m</Td>
                          <Td numeric>{wc.packMin}m</Td>
                          <Td numeric>${o.total.toFixed(2)}</Td>
                          <Td>
                            <Badge
                              tone={
                                st === 'ready' || st === 'collected'
                                  ? 'ok'
                                  : st === 'released' || st === 'cancelled'
                                    ? 'bad'
                                    : st === 'waitlist'
                                      ? 'warn'
                                      : 'neutral'
                              }
                            >
                              {st}
                            </Badge>
                          </Td>
                        </Tr>
                      );
                    })}
                  </tbody>
                </Table>
              </TableWrap>
            </div>
          }
        />
      )}
    </DataState>
  );
}
