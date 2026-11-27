import { useCallback, useMemo, useState } from 'react';

import { useAsync } from '@x10/shared/lib';
import { useApp } from '@x10/shared/runtime';
import {
  Button,
  Callout,
  DataState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Select,
  Stat,
  StatStrip,
} from '@x10/shared/ui';

import { CUTOFF_DAYS, DEPOSIT_DUE_H, DEPOSIT_PCT } from '../domain/config';
import {
  depositForTotal,
  formatDayShort,
  formatTimeShort,
  slotAvailability,
  workContent,
} from '../domain/rules';
import { groupLinesByOrder, loadSnapshot, placePreorder } from '../domain/store';
import type { Schema } from '../model';

export function OrderingWindowPage() {
  const { store, me } = useApp<Schema>();
  const load = useCallback(() => loadSnapshot(store), [store]);
  const state = useAsync(load, [load]);

  const [menuItemId, setMenuItemId] = useState('m-snowflake');
  const [dozens, setDozens] = useState('2');
  const [note, setNote] = useState('');
  const [busySlot, setBusySlot] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  const now = useMemo(() => new Date(), [state.data]);

  async function onBook(pickupIso: string, joinWaitlist = false) {
    setErr(null);
    setOkMsg(null);
    setBusySlot(pickupIso);
    try {
      const order = await placePreorder(
        store,
        me,
        {
          pickupAt: pickupIso,
          items: [{ menuItemId, dozens: Math.max(1, Number(dozens) || 1) }],
          note: note.trim() || null,
          joinWaitlistIfFull: joinWaitlist,
        },
        now,
      );
      setOkMsg(
        order.status === 'waitlist'
          ? `Added to waitlist for ${formatDayShort(order.pickupAt)} at ${formatTimeShort(order.pickupAt)}.`
          : `Order confirmed! Deposit of $${order.depositDue.toFixed(2)} due within ${DEPOSIT_DUE_H} hours.`,
      );
      await state.reload();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Could not place order.');
    } finally {
      setBusySlot(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <PageHeader
        title="Ordering window"
        subtitle={`Only capable-to-promise pickup slots are offered · ${CUTOFF_DAYS}-day cutoff · ${Math.round(DEPOSIT_PCT * 100)}% deposit`}
      />

      {err && <InlineError error={err} />}
      {okMsg && <Callout tone="ok" title={okMsg} />}

      <DataState state={state}>
        {(snap) => {
          const menuById = new Map(snap.menu.map((m) => [m.id, m]));
          const linesByOrder = groupLinesByOrder(snap.lines);
          const qty = Math.max(1, Number(dozens) || 1);
          const selLines = [{ menuItemId, dozens: qty }];
          const wc = workContent(selLines, menuById);
          const slots = slotAvailability(selLines, menuById, snap.capacities, snap.orders, linesByOrder, now, !!me.isAdmin);
          const openSlots = slots.filter((s) => s.available);

          return (
            <div className="space-y-6">
              <StatStrip>
                <Stat label="Oven / Decor / Pack" value={`${wc.ovenMin}m / ${wc.decorMin}m / ${wc.packMin}m`} />
                <Stat label="Rest + Cool + Set" value={`${wc.maxRestH}h + ${wc.maxCoolMin}m + ${wc.maxSetH}h`} />
                <Stat label="Order total" value={`$${wc.totalPrice.toFixed(2)}`} />
                <Stat label="30% deposit" value={`$${depositForTotal(wc.totalPrice).toFixed(2)}`} />
              </StatStrip>

              <Section title="Choose your festive box">
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Menu item" htmlFor="ord-item">
                    <Select id="ord-item" value={menuItemId} onChange={(e) => setMenuItemId(e.target.value)}>
                      {snap.menu.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} (${m.price}/{m.unitLabel})
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Dozens" htmlFor="ord-dozens">
                    <Input
                      id="ord-dozens"
                      type="number"
                      min="1"
                      max="12"
                      value={dozens}
                      onChange={(e) => setDozens(e.target.value)}
                    />
                  </Field>
                  <Field label="Note (optional)" htmlFor="ord-note">
                    <Input
                      id="ord-note"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Ribbon colour or allergy note"
                    />
                  </Field>
                </div>
              </Section>

              <Section
                title="Feasible pickup slots"
                description={`${openSlots.length} of ${slots.length} slots can be baked, iced, and set in time`}
              >
                {openSlots.length === 0 ? (
                  <Callout tone="warn" title="No open slots fit this order size">
                    Reduce dozens or join the waitlist on a full day below.
                  </Callout>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {openSlots.slice(0, 12).map((s) => {
                      const iso = s.pickupAt.toISOString();
                      return (
                        <div
                          key={iso}
                          className="flex items-center justify-between rounded-lg border border-border bg-surface p-3"
                          data-testid={`slot-${s.dayKey}-${s.pickupAt.getHours()}`}
                        >
                          <div>
                            <div className="text-sm font-medium text-fg">{formatDayShort(s.pickupAt)}</div>
                            <div className="font-mono text-xs text-muted">{formatTimeShort(s.pickupAt)} pickup</div>
                          </div>
                          <Button size="sm" disabled={busySlot === iso} onClick={() => onBook(iso)}>
                            Reserve
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Section>

              <Section title="Unavailable slots (why they are closed)">
                <div className="grid gap-2 sm:grid-cols-2">
                  {slots
                    .filter((s) => !s.available)
                    .slice(0, 6)
                    .map((s) => {
                      const iso = s.pickupAt.toISOString();
                      return (
                        <div
                          key={iso}
                          className="flex items-center justify-between rounded-lg border border-border bg-surface/60 p-3"
                        >
                          <div>
                            <div className="text-xs font-medium text-fg">
                              {formatDayShort(s.pickupAt)} {formatTimeShort(s.pickupAt)}
                            </div>
                            <div className="text-xs text-muted">{s.reason}</div>
                          </div>
                          <Button size="sm" variant="ghost" disabled={busySlot === iso} onClick={() => onBook(iso, true)}>
                            Waitlist
                          </Button>
                        </div>
                      );
                    })}
                </div>
              </Section>
            </div>
          );
        }}
      </DataState>
    </div>
  );
}
