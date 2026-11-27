import { entity, int, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read', {
  policy: (claims, item) => claims.sub.eq(item.customerSub).or(claims.sub.eq(item.bakerSub)),
})
@role('authenticated', 'create', {
  policy: (claims, item) => claims.sub.eq(item.customerSub),
})
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.customerSub).or(claims.sub.eq(item.bakerSub)),
  exclude: ['customerSub', 'bakerSub'],
})
@role('authenticated', 'delete', {
  policy: (claims, item) => claims.sub.eq(item.customerSub).or(claims.sub.eq(item.bakerSub)),
})
export class PreorderLine {
  @uuid()
  id!: string;

  @uuid()
  preorderId!: string;

  @uuid()
  menuItemId!: string;

  @int()
  dozens!: number;

  @text({ min: 1, max: 120 })
  customerSub!: string;

  @text({ min: 1, max: 120 })
  bakerSub!: string;
}
