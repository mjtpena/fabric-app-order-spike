import { useCallback, useMemo, useState } from 'react';

import { useAsync } from '@x10/shared/lib';
import { useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  Callout,
  DataState,
  InlineError,
  PageHeader,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { checkSlot, formatDayShort, formatTimeShort, workContent } from '../domain/rules';
import { groupLinesByOrder, loadSnapshot, updateOrderStatus } from '../domain/store';
import type { Schema } from '../model';

export function WaitlistPage() {
  const { store, me } = useApp<Schema>();
  const load = useCallback(() => loadSnapshot(store), [store]);
  const state = useAsync(load, [load]);
  const now = useMemo(() => new Date(), [state.data]);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function onPromote(orderId: string) {
    setErr(null);
    setMsg(null);
    setBusyId(orderId);
    try {
      await updateOrderStatus(store, me, orderId, 'confirmed', now);
      setMsg('Waitlisted order promoted to confirmed.');
      await state.reload();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Could not promote order.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <PageHeader title="Waitlist" subtitle="First-in, first-out queue with live capacity fit checks" />
      {err && <InlineError error={err} />}
      {msg && <Callout tone="ok" title={msg} />}

      <DataState state={state}>
        {(snap) => {
          const menuById = new Map(snap.menu.map((m) => [m.id, m]));
          const linesByOrder = groupLinesByOrder(snap.lines);
          const waitlisted = snap.orders
            .filter((o) => o.status === 'waitlist')
            .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

          return (
            <TableWrap>
              <Table>
                <thead>
                  <Tr>
                    <Th>#</Th>
                    <Th>Customer</Th>
                    <Th>Requested pickup</Th>
                    <Th numeric>Oven / Decor</Th>
                    <Th>Fit status</Th>
                    <Th>Action</Th>
                  </Tr>
                </thead>
                <tbody>
                  {waitlisted.map((o, idx) => {
                    const lines = linesByOrder.get(o.id) ?? [];
                    const wc = workContent(lines, menuById);
                    const fit = checkSlot(
                      new Date(o.pickupAt),
                      lines,
                      menuById,
                      snap.capacities,
                      snap.orders,
                      linesByOrder,
                      now,
                      true,
                    );
                    return (
                      <Tr key={o.id} data-testid={`waitlist-row-${o.id}`}>
                        <Td className="font-mono text-xs">{idx + 1}</Td>
                        <Td className="font-medium text-fg">{o.customerName}</Td>
                        <Td className="font-mono text-xs">
                          {formatDayShort(o.pickupAt)} {formatTimeShort(o.pickupAt)}
                        </Td>
                        <Td numeric>
                          {wc.ovenMin}m / {wc.decorMin}m
                        </Td>
                        <Td>
                          <Badge tone={fit.available ? 'ok' : 'warn'}>
                            {fit.available ? 'Fits now' : fit.reason ?? 'Full'}
                          </Badge>
                        </Td>
                        <Td>
                          {me.isAdmin && fit.available && (
                            <Button size="sm" disabled={busyId === o.id} onClick={() => onPromote(o.id)}>
                              Promote
                            </Button>
                          )}
                        </Td>
                      </Tr>
                    );
                  })}
                </tbody>
              </Table>
            </TableWrap>
          );
        }}
      </DataState>
    </div>
  );
}
