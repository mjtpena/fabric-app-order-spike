import { boolean, date, decimal, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read', {
  policy: (claims, item) => claims.sub.eq(item.customerSub).or(claims.sub.eq(item.bakerSub)),
})
@role('authenticated', 'create', {
  policy: (claims, item) => claims.sub.eq(item.customerSub),
})
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.customerSub).or(claims.sub.eq(item.bakerSub)),
  exclude: ['customerSub', 'bakerSub', 'createdAt'],
})
@role('authenticated', 'delete', {
  policy: (claims, item) => claims.sub.eq(item.customerSub).or(claims.sub.eq(item.bakerSub)),
})
export class Preorder {
  @uuid()
  id!: string;

  @text({ min: 1, max: 120 })
  customerSub!: string;

  @text({ min: 1, max: 100 })
  customerName!: string;

  @text({ min: 1, max: 120 })
  bakerSub!: string;

  @date()
  pickupAt!: Date;

  @set('requested', 'confirmed', 'in-progress', 'ready', 'collected', 'waitlist', 'cancelled')
  status!: 'requested' | 'confirmed' | 'in-progress' | 'ready' | 'collected' | 'waitlist' | 'cancelled';

  @decimal()
  depositDue!: number;

  @boolean()
  depositPaid!: boolean;

  @date({ optional: true })
  confirmedAt?: Date;

  @decimal()
  total!: number;

  @text({ max: 300, optional: true })
  note?: string;

  @date()
  createdAt!: Date;
}
