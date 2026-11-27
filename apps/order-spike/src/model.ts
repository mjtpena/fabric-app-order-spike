import type { EntityDefs } from '@x10/shared/data';
import { AppMarkerDef, PersonDef, type AppMarker, type Person } from '@x10/shared/identity';

export type PreorderStatus =
  | 'requested'
  | 'confirmed'
  | 'in-progress'
  | 'ready'
  | 'collected'
  | 'waitlist'
  | 'cancelled';

export const limits = {
  itemName: { min: 2, max: 60 },
  unitLabel: { min: 1, max: 20 },
  customerName: { min: 1, max: 100 },
  note: { max: 300 },
} as const;

export interface MenuItem {
  id: string;
  name: string;
  unitLabel: string;
  price: number;
  batchDozens: number;
  bakeMin: number;
  restHours: number;
  coolMin: number;
  decorMinPerDozen: number;
  setHours: number;
  packMinPerDozen: number;
  active: boolean;
}

export interface DayCapacity {
  id: string;
  day: string;
  ovenMin: number;
  decorMin: number;
  packMin: number;
  pickupsPerHour: number;
  open: boolean;
}

export interface Preorder {
  id: string;
  customerSub: string;
  customerName: string;
  bakerSub: string;
  pickupAt: string;
  status: PreorderStatus;
  depositDue: number;
  depositPaid: boolean;
  confirmedAt: string | null;
  total: number;
  note: string | null;
  createdAt: string;
}

export interface PreorderLine {
  id: string;
  preorderId: string;
  menuItemId: string;
  dozens: number;
  customerSub: string;
  bakerSub: string;
}

export type Schema = {
  Person: Person;
  AppMarker: AppMarker;
  MenuItem: MenuItem;
  DayCapacity: DayCapacity;
  Preorder: Preorder;
  PreorderLine: PreorderLine;
};

export const defs: EntityDefs<Schema> = {
  Person: PersonDef,
  AppMarker: AppMarkerDef,
  MenuItem: {
    name: 'MenuItem',
    fields: {
      id: 'uuid',
      name: 'text',
      unitLabel: 'text',
      price: 'decimal',
      batchDozens: 'int',
      bakeMin: 'int',
      restHours: 'int',
      coolMin: 'int',
      decorMinPerDozen: 'decimal',
      setHours: 'int',
      packMinPerDozen: 'decimal',
      active: 'bool',
    },
  },
  DayCapacity: {
    name: 'DayCapacity',
    fields: {
      id: 'uuid',
      day: 'date',
      ovenMin: 'int',
      decorMin: 'int',
      packMin: 'int',
      pickupsPerHour: 'int',
      open: 'bool',
    },
  },
  Preorder: {
    name: 'Preorder',
    fields: {
      id: 'uuid',
      customerSub: 'text',
      customerName: 'text',
      bakerSub: 'text',
      pickupAt: 'date',
      status: 'set',
      depositDue: 'decimal',
      depositPaid: 'bool',
      confirmedAt: 'date',
      total: 'decimal',
      note: 'text',
      createdAt: 'date',
    },
  },
  PreorderLine: {
    name: 'PreorderLine',
    fields: {
      id: 'uuid',
      preorderId: 'uuid',
      menuItemId: 'uuid',
      dozens: 'int',
      customerSub: 'text',
      bakerSub: 'text',
    },
  },
};
