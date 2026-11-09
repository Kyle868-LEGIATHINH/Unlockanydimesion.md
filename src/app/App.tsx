import { lazy, Suspense, useEffect, useState } from 'react';
import { NAVIGATION } from './navigation';
import type { PageId } from './navigation';
import { usePuzzleController } from './usePuzzleController';
import { AppShell } from '../layouts/AppShell';
import { OverviewPage } from '../pages/OverviewPage';

const PuzzleStudioPage = lazy(() => import('../pages/PuzzleStudioPage').then((module) => ({ default: module.PuzzleStudioPage })));
const SolverPage = lazy(() => import('../pages/SolverPage').then((module) => ({ default: module.SolverPage })));
const AlgorithmLabPage = lazy(() => import('../pages/AlgorithmLabPage').then((module) => ({ default: module.AlgorithmLabPage })));
const HardwareMonitorPage = lazy(() => import('../pages/HardwareMonitorPage').then((module) => ({ default: module.HardwareMonitorPage })));
const BenchmarkPage = lazy(() => import('../pages/BenchmarkPage').then((module) => ({ default: module.BenchmarkPage })));
const HistoryPage = lazy(() => import('../pages/HistoryPage').then((module) => ({ default: module.HistoryPage })));
const SettingsPage = lazy(() => import('../pages/SettingsPage').then((module) => ({ default: module.SettingsPage })));

const pageIds = new Set<PageId>(NAVIGATION.map((item) => item.id));

function pageFromHash(): PageId {
  if (typeof window === 'undefined') return 'overview';
  const candidate = window.location.hash.replace(/^#\/?/, '') as PageId;
  return pageIds.has(candidate) ? candidate : 'overview';
}

export function App() {
  const controller = usePuzzleController();
  const [activePage, setActivePage] = useState<PageId>(pageFromHash);

  useEffect(() => {
    const update = () => setActivePage(pageFromHash());
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);

  const navigate = (page: PageId) => {
    if (window.location.hash !== `#/${page}`) window.location.hash = `/${page}`;
    setActivePage(page);
  };

  let page;
  if (activePage === 'studio') page = <PuzzleStudioPage controller={controller} />;
  else if (activePage === 'solver') page = <SolverPage controller={controller} />;
  else if (activePage === 'algorithm') page = <AlgorithmLabPage controller={controller} />;
  else if (activePage === 'hardware') page = <HardwareMonitorPage controller={controller} />;
  else if (activePage === 'benchmark') page = <BenchmarkPage controller={controller} />;
  else if (activePage === 'history') page = <HistoryPage controller={controller} />;
  else if (activePage === 'settings') page = <SettingsPage controller={controller} />;
  else page = <OverviewPage controller={controller} onNavigate={navigate} />;

  return (
    <AppShell activePage={activePage} onNavigate={navigate} controller={controller}>
      <Suspense fallback={<div className="page-loading"><span /><strong>Loading workspace</strong></div>}>
        {page}
      </Suspense>
    </AppShell>
  );
}
