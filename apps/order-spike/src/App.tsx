import { Navigate, Route, Routes } from 'react-router-dom';

import { AppShell } from '@x10/shared/runtime';

import { AboutPage } from './pages/AboutPage';
import { BakePlanPage } from './pages/BakePlanPage';
import { HomePage } from './pages/HomePage';
import { OrderingWindowPage } from './pages/OrderingWindowPage';
import { PickupShelfPage } from './pages/PickupShelfPage';
import { WaitlistPage } from './pages/WaitlistPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<AppShell immersive><HomePage /></AppShell>} />
      <Route path="/order" element={<AppShell><OrderingWindowPage /></AppShell>} />
      <Route path="/bake-plan" element={<AppShell><BakePlanPage /></AppShell>} />
      <Route path="/waitlist" element={<AppShell><WaitlistPage /></AppShell>} />
      <Route path="/shelf" element={<AppShell><PickupShelfPage /></AppShell>} />
      <Route path="/about" element={<AppShell><AboutPage /></AppShell>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
