import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  Boxes,
  FlaskConical,
  Gauge,
  History,
  LayoutDashboard,
  ScanSearch,
  Settings,
} from 'lucide-react';

export type PageId =
  | 'overview'
  | 'studio'
  | 'solver'
  | 'algorithm'
  | 'hardware'
  | 'benchmark'
  | 'history'
  | 'settings';

export interface NavigationItem {
  readonly id: PageId;
  readonly label: string;
  readonly icon: LucideIcon;
  readonly shortcut: string;
}

export const NAVIGATION: readonly NavigationItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, shortcut: '01' },
  { id: 'studio', label: 'Puzzle Studio', icon: Boxes, shortcut: '02' },
  { id: 'solver', label: '3D Solver', icon: ScanSearch, shortcut: '03' },
  { id: 'algorithm', label: 'Algorithm Lab', icon: FlaskConical, shortcut: '04' },
  { id: 'hardware', label: 'Hardware Monitor', icon: Activity, shortcut: '05' },
  { id: 'benchmark', label: 'Benchmark', icon: Gauge, shortcut: '06' },
  { id: 'history', label: 'History', icon: History, shortcut: '07' },
  { id: 'settings', label: 'Settings', icon: Settings, shortcut: '08' },
];
