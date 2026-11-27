import { boolean, decimal, entity, int, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create')
@role('authenticated', 'update')
@role('authenticated', 'delete')
export class MenuItem {
  @uuid()
  id!: string;

  @text({ min: 2, max: 60 })
  name!: string;

  @text({ min: 1, max: 20 })
  unitLabel!: string;

  @decimal()
  price!: number;

  @int()
  batchDozens!: number;

  @int()
  bakeMin!: number;

  @int()
  restHours!: number;

  @int()
  coolMin!: number;

  @decimal()
  decorMinPerDozen!: number;

  @int()
  setHours!: number;

  @decimal()
  packMinPerDozen!: number;

  @boolean()
  active!: boolean;
}
