import { useCallback, useMemo, useState } from 'react';

import { useAsync, usePolling } from '@x10/shared/lib';
import { useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  Callout,
  DataState,
  InlineError,
  Meter,
  PageHeader,
  Section,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { computeDayLoad, dayKey, effectiveStatus, formatDayShort, formatTimeShort, workContent } from '../domain/rules';
import { cancelOrderAndPromote, groupLinesByOrder, loadSnapshot, markDepositPaid, updateOrderStatus } from '../domain/store';
import type { Schema } from '../model';

export function BakePlanPage() {
  const { store, me } = useApp<Schema>();
  const load = useCallback(() => loadSnapshot(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const now = useMemo(() => new Date(), [state.data]);

  async function onCancel(orderId: string) {
    setErr(null);
    setMsg(null);
    setBusyId(orderId);
    try {
      const { promoted } = await cancelOrderAndPromote(store, me, orderId, now);
      setMsg(
        promoted
          ? `Order cancelled. Promoted waitlisted order for ${promoted.customerName}!`
          : 'Order cancelled and capacity freed.',
      );
      await state.reload();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Could not cancel order.');
    } finally {
      setBusyId(null);
    }
  }

  async function onMarkPaid(orderId: string) {
    setErr(null);
    setBusyId(orderId);
    try {
      await markDepositPaid(store, me, orderId);
      await state.reload();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Could not update deposit.');
    } finally {
      setBusyId(null);
    }
  }

  async function onAdvance(orderId: string, next: 'in-progress' | 'ready') {
    setErr(null);
    setBusyId(orderId);
    try {
      await updateOrderStatus(store, me, orderId, next, now);
      await state.reload();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Could not update status.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <PageHeader title="Bake plan" subtitle="Stage totals per day matching the brass spikes" />
      {err && <InlineError error={err} />}
      {msg && <Callout tone="ok" title={msg} />}

      <DataState state={state}>
        {(snap) => {
          const menuById = new Map(snap.menu.map((m) => [m.id, m]));
          const linesByOrder = groupLinesByOrder(snap.lines);
          const sortedCaps = [...snap.capacities].sort(
            (a, b) => new Date(a.day).getTime() - new Date(b.day).getTime(),
          );

          return (
            <div className="space-y-6">
              <Section title="Daily stage totals">
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Pickup day</Th>
                        <Th numeric>Oven</Th>
                        <Th numeric>Decorating</Th>
                        <Th numeric>Packing</Th>
                        <Th numeric>Tickets</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {sortedCaps.map((cap) => {
                        const dk = dayKey(cap.day);
                        const ld = computeDayLoad(dk, snap.orders, linesByOrder, menuById, now);
                        const decorPct = Math.round((ld.decorUsed / cap.decorMin) * 100);
                        return (
                          <Tr key={cap.id} data-testid={`plan-day-${dk}`} data-decor-used={ld.decorUsed} data-oven-used={ld.ovenUsed}>
                            <Td className="font-medium text-fg">{formatDayShort(cap.day)}</Td>
                            <Td numeric>
                              {ld.ovenUsed} / {cap.ovenMin}m
                            </Td>
                            <Td numeric>
                              <div className="flex flex-col items-end gap-1">
                                <span>
                                  {ld.decorUsed} / {cap.decorMin}m ({decorPct}%)
                                </span>
                                <div className="w-24">
                                  <Meter value={decorPct} max={100} />
                                </div>
                              </div>
                            </Td>
                            <Td numeric>
                              {ld.packUsed} / {cap.packMin}m
                            </Td>
                            <Td numeric>{ld.activeOrders.length}</Td>
                          </Tr>
                        );
                      })}
                    </tbody>
                  </Table>
                </TableWrap>
              </Section>

              <Section title="Active ticket sequence">
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Customer</Th>
                        <Th>Pickup</Th>
                        <Th numeric>Work</Th>
                        <Th>Deposit</Th>
                        <Th>Status</Th>
                        <Th>Actions</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {snap.orders
                        .filter((o) => o.status !== 'cancelled' && o.status !== 'waitlist' && o.status !== 'collected')
                        .sort((a, b) => new Date(a.pickupAt).getTime() - new Date(b.pickupAt).getTime())
                        .map((o) => {
                          const wc = workContent(linesByOrder.get(o.id) ?? [], menuById);
                          const st = effectiveStatus(o, now);
                          return (
                            <Tr key={o.id} data-testid={`plan-order-${o.id}`}>
                              <Td className="font-medium text-fg">{o.customerName}</Td>
                              <Td className="font-mono text-xs">
                                {formatDayShort(o.pickupAt)} {formatTimeShort(o.pickupAt)}
                              </Td>
                              <Td numeric>
                                {wc.ovenMin}/{wc.decorMin}/{wc.packMin}m
                              </Td>
                              <Td>
                                {o.depositPaid ? (
                                  <Badge tone="ok">Paid</Badge>
                                ) : st === 'released' ? (
                                  <Badge tone="bad">Released</Badge>
                                ) : (
                                  <Badge tone="warn">Due ${o.depositDue.toFixed(0)}</Badge>
                                )}
                              </Td>
                              <Td>
                                <Badge tone={st === 'ready' ? 'ok' : st === 'released' ? 'bad' : 'neutral'}>{st}</Badge>
                              </Td>
                              <Td>
                                {me.isAdmin && st !== 'released' && (
                                  <div className="flex flex-wrap gap-1.5">
                                    {!o.depositPaid && (
                                      <Button size="sm" variant="ghost" disabled={busyId === o.id} onClick={() => onMarkPaid(o.id)}>
                                        Mark paid
                                      </Button>
                                    )}
                                    {o.status === 'confirmed' && (
                                      <Button size="sm" variant="ghost" disabled={busyId === o.id} onClick={() => onAdvance(o.id, 'in-progress')}>
                                        Start
                                      </Button>
                                    )}
                                    {o.status === 'in-progress' && (
                                      <Button size="sm" variant="ghost" disabled={busyId === o.id} onClick={() => onAdvance(o.id, 'ready')}>
                                        Ready
                                      </Button>
                                    )}
                                    <Button size="sm" variant="ghost" disabled={busyId === o.id} onClick={() => onCancel(o.id)}>
                                      Cancel
                                    </Button>
                                  </div>
                                )}
                              </Td>
                            </Tr>
                          );
                        })}
                    </tbody>
                  </Table>
                </TableWrap>
              </Section>
            </div>
          );
        }}
      </DataState>
    </div>
  );
}
