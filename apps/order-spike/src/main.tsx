import { CalendarClock, Flame, Info, ListOrdered, PackageCheck, ShoppingBag } from 'lucide-react';

import { mountApp } from '@x10/shared/runtime';

import { App } from './App';
import { config } from './app.config';
import './index.css';

const ICONS = [Flame, ShoppingBag, CalendarClock, ListOrdered, PackageCheck, Info];

mountApp(
  {
    ...config,
    nav: config.nav.map((item, i) => {
      const Icon = ICONS[i];
      return { ...item, icon: Icon ? <Icon size={16} /> : undefined };
    }),
  },
  <App />,
);
