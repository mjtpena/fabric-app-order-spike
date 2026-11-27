import { Callout, PageHeader, Section, Stat, StatStrip } from '@x10/shared/ui';

import { CUTOFF_DAYS, DEPOSIT_DUE_H, DEPOSIT_PCT, MIN_LEAD_H } from '../domain/config';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <PageHeader title="About Order Spike" subtitle="Day 4.8 · Capable-to-promise bakery pre-order capacity" />

      <Section title="What it does">
        <p className="text-sm leading-relaxed text-fg">
          Home and artisan bakeries often over-promise holiday box pickups by message, forgetting that royal icing
          requires eight hours to set, dough needs an overnight rest, and there are two ovens and one pair of hands.
          Order Spike chains every order backwards through packing, icing set, decorating, cooling, baking, and resting
          against each day&apos;s remaining capacity so only feasible pickup slots are ever promised.
        </p>
      </Section>

      <Section title="Rules & thresholds">
        <StatStrip>
          <Stat label="Min lead time" value={`${MIN_LEAD_H} hours`} />
          <Stat label="Order cutoff" value={`${CUTOFF_DAYS} days`} />
          <Stat label="Deposit" value={`${Math.round(DEPOSIT_PCT * 100)}%`} />
          <Stat label="Deposit window" value={`${DEPOSIT_DUE_H} hours`} />
        </StatStrip>

        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-fg">
          <li>
            <strong>Work content:</strong> oven minutes = ceil(dozens ÷ batchDozens) × bakeMin; decorate and pack
            minutes scale linearly per dozen; rest, cool, and icing set times are waiting periods that use zero oven or
            bench capacity.
          </li>
          <li>
            <strong>Capable-to-promise:</strong> backward chaining verifies every stage lands at or after now plus{' '}
            {MIN_LEAD_H} hours on open days with remaining oven, decorating, packing, and hourly pickup capacity.
          </li>
          <li>
            <strong>Waitlist promotion:</strong> when a cancellation frees capacity, the first waitlisted order (FIFO)
            that now fits is automatically promoted.
          </li>
          <li>
            <strong>Deposit release:</strong> a confirmed order whose {Math.round(DEPOSIT_PCT * 100)}% deposit remains
            unpaid after {DEPOSIT_DUE_H} hours automatically releases its capacity from the clock.
          </li>
        </ul>
      </Section>

      <Callout tone="neutral" title="Process support notice">
        Order Spike supports bakery production scheduling and pre-order capacity planning. It is not financial, tax, or
        food-safety compliance advice.
      </Callout>
    </div>
  );
}
