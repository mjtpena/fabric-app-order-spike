import type { DemoScript } from '@x10/shared/demo';

export const script: DemoScript = {
  title: 'Order Spike — Capable-to-Promise Bakery Pre-orders',
  scenes: [
    {
      id: 'order-spike',
      say: [
        'Taking holiday box orders by message makes it easy to promise seventeen Friday pickups when royal icing needs eight hours to set.',
      ],
      run: async (h) => {
        await h.goto('/');
        await h.page.getByTestId('order-spike-svg').waitFor();
        await h.pause(1500);
      },
    },
    {
      id: 'centrepiece',
      say: [
        'Order Spike puts ten days of capacity onto brass ticket spikes under a warm pass-through lamp, with each paper chit sized to its work in minutes.',
      ],
      run: async (h) => {
        await h.pause(1500);
      },
    },
    {
      id: 'lens-switch',
      say: [
        'Switching between Oven, Decorating, and Packing lenses shows which stage is the real bottleneck on each day.',
      ],
      run: async (h) => {
        await h.click(h.page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Oven load/i }));
        await h.pause(1400);
      },
    },
    {
      id: 'view-as',
      say: [
        'Customers never see other buyers; switching to Customer view shows only the open capacity left on each spike.',
      ],
      run: async (h) => {
        await h.click(h.page.getByRole('radiogroup', { name: /View as/i }).getByRole('radio', { name: /Customer/i }));
        await h.pause(1400);
      },
    },
    {
      id: 'ordering-window',
      say: [
        'In the Ordering window, every order chains backwards through packing, icing set, decorating, cooling, baking, and dough rest before offering a slot.',
      ],
      run: async (h) => {
        await h.click(h.page.getByRole('link', { name: /Ordering Window/i }));
        await h.pause(1500);
      },
    },
    {
      id: 'bake-plan',
      say: [
        'In the Bake plan, cancelling a confirmed ticket immediately promotes the first waitlisted order that now fits.',
      ],
      run: async (h) => {
        await h.click(h.page.getByRole('link', { name: /Bake Plan/i }));
        await h.pause(1500);
      },
    },
  ],
};
