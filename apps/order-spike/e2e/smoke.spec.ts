import { expect, test } from '@playwright/test';

import { openApp } from '@x10/shared/e2e';

const BAKER = 'Alex Rivera';
const CUSTOMER = 'Sam Taylor';

test.describe('Order Spike smoke & acceptance criteria', () => {
  test('loads order spikes, switches lenses & view-as, and matches Bake Plan load (AC5)', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await openApp(page, '/?nowebgl=1', BAKER);
    await expect(page.getByTestId('order-spike-svg')).toBeVisible();

    // Capture decorating load on Day 4 spike (96% decorating day = 192 min)
    const spikes = page.locator('[data-testid^="spike-day-"]');
    const fourthSpike = spikes.nth(3);
    const spikeDayAttr = await fourthSpike.getAttribute('data-testid');
    const dk = spikeDayAttr!.replace('spike-day-', '');
    const spikeUsedMin = Number(await fourthSpike.getAttribute('data-used-min'));
    expect(spikeUsedMin).toBe(192);

    // Switch lens to Oven load and back
    await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Oven load/i }).click();
    await expect(page.getByTestId('order-spike-svg')).toBeVisible();

    // Verify List view shows orders
    await page.getByRole('radio', { name: 'List' }).click();
    await expect(page.getByText('All pre-orders')).toBeVisible();

    // AC5: Navigate to Bake Plan and verify Day 4 decorating load equals spike used min
    await page.getByRole('link', { name: /Bake Plan/i }).click();
    const planRow = page.getByTestId(`plan-day-${dk}`);
    await expect(planRow).toBeVisible();
    const planDecorUsed = Number(await planRow.getAttribute('data-decor-used'));
    expect(planDecorUsed).toBe(spikeUsedMin);

    expect(errors).toEqual([]);
  });

  test('customer can reserve a feasible pickup slot in Ordering Window', async ({ page }) => {
    await openApp(page, '/order', CUSTOMER);
    const firstReserve = page.getByRole('button', { name: 'Reserve' }).first();
    await expect(firstReserve).toBeVisible();
    await firstReserve.click();
    await expect(page.getByText(/Order confirmed/i)).toBeVisible();
  });

  test('AC3: cancelling an order in Bake Plan promotes a waitlisted order', async ({ page }) => {
    await openApp(page, '/bake-plan', BAKER);
    // ord-11 is on Day 4 where ord-15 is waitlisted and fits
    const row = page.getByTestId('plan-order-ord-11');
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByText(/Promoted waitlisted order/i)).toBeVisible();
  });
});
