import { boolean, date, entity, int, role, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create')
@role('authenticated', 'update')
@role('authenticated', 'delete')
export class DayCapacity {
  @uuid()
  id!: string;

  @date()
  day!: Date;

  @int()
  ovenMin!: number;

  @int()
  decorMin!: number;

  @int()
  packMin!: number;

  @int()
  pickupsPerHour!: number;

  @boolean()
  open!: boolean;
}
