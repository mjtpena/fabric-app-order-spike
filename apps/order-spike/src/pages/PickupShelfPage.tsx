import { useCallback, useState } from 'react';

import { useAsync } from '@x10/shared/lib';
import { useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  DataState,
  InlineError,
  PageHeader,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { formatDayShort, formatTimeShort } from '../domain/rules';
import { loadSnapshot, updateOrderStatus } from '../domain/store';
import type { Schema } from '../model';

export function PickupShelfPage() {
  const { store, me } = useApp<Schema>();
  const load = useCallback(() => loadSnapshot(store), [store]);
  const state = useAsync(load, [load]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function onCollect(orderId: string) {
    setErr(null);
    setBusyId(orderId);
    try {
      await updateOrderStatus(store, me, orderId, 'collected');
      await state.reload();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Could not mark collected.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <PageHeader title="Pickup shelf" subtitle="Ready boxes waiting under the pass-through lamp and collected orders" />
      {err && <InlineError error={err} />}

      <DataState state={state}>
        {(snap) => {
          const shelf = snap.orders
            .filter((o) => o.status === 'ready' || o.status === 'collected')
            .sort((a, b) => new Date(a.pickupAt).getTime() - new Date(b.pickupAt).getTime());

          return (
            <div className="space-y-6">
              <StatStrip>
                <Stat label="Ready for pickup" value={String(shelf.filter((o) => o.status === 'ready').length)} />
                <Stat label="Collected" value={String(shelf.filter((o) => o.status === 'collected').length)} />
              </StatStrip>

              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Customer</Th>
                      <Th>Pickup window</Th>
                      <Th numeric>Total</Th>
                      <Th>Status</Th>
                      <Th>Action</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {shelf.map((o) => (
                      <Tr key={o.id}>
                        <Td className="font-medium text-fg">{o.customerName}</Td>
                        <Td className="font-mono text-xs">
                          {formatDayShort(o.pickupAt)} {formatTimeShort(o.pickupAt)}
                        </Td>
                        <Td numeric>${o.total.toFixed(2)}</Td>
                        <Td>
                          <Badge tone={o.status === 'collected' ? 'neutral' : 'ok'}>{o.status}</Badge>
                        </Td>
                        <Td>
                          {me.isAdmin && o.status === 'ready' && (
                            <Button size="sm" disabled={busyId === o.id} onClick={() => onCollect(o.id)}>
                              Mark collected
                            </Button>
                          )}
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
            </div>
          );
        }}
      </DataState>
    </div>
  );
}
