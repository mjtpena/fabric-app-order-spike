import { AppMarker } from './AppMarker.js';
import { DayCapacity } from './DayCapacity.js';
import { MenuItem } from './MenuItem.js';
import { Person } from './Person.js';
import { Preorder } from './Preorder.js';
import { PreorderLine } from './PreorderLine.js';

export type AppSchema = {
  Person: Person;
  AppMarker: AppMarker;
  MenuItem: MenuItem;
  DayCapacity: DayCapacity;
  Preorder: Preorder;
  PreorderLine: PreorderLine;
};

export const schema = [Person, AppMarker, MenuItem, DayCapacity, Preorder, PreorderLine];
