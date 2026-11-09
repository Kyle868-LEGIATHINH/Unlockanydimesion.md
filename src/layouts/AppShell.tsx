import { Box, ChevronRight, Menu, X } from 'lucide-react';
import { useState } from 'react';
import type { PropsWithChildren } from 'react';
import { NAVIGATION } from '../app/navigation';
import type { PageId } from '../app/navigation';
import type { PuzzleController } from '../app/usePuzzleController';
import { StatusBadge } from '../components/ui';
import { formatDimensions } from '../utils/format';

export function AppShell({
  activePage,
  onNavigate,
  controller,
  children,
}: PropsWithChildren<{
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  controller: PuzzleController;
}>) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const activeItem = NAVIGATION.find((item) => item.id === activePage)!;

  const navigate = (page: PageId) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileOpen ? 'sidebar--open' : ''}`}>
        <div className="brand">
          <div className="brand__mark"><Box size={20} strokeWidth={1.8} /></div>
          <div>
            <strong>NEXUS</strong>
            <span>UNIVERSAL SOLVER</span>
          </div>
          <button
            type="button"
            className="sidebar__close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="navigation" aria-label="Main navigation">
          <p className="navigation__label">WORKSPACE</p>
          {NAVIGATION.map((item) => {
            const Icon = item.icon;
            const active = item.id === activePage;
            return (
              <button
                type="button"
                key={item.id}
                className={`navigation__item ${active ? 'navigation__item--active' : ''}`}
                onClick={() => navigate(item.id)}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={17} strokeWidth={1.8} />
                <span>{item.label}</span>
                <small>{item.shortcut}</small>
              </button>
            );
          })}
        </nav>

        <div className="sidebar__system">
          <div className="sidebar__system-row">
            <span className="live-dot" />
            <span>Engine online</span>
          </div>
          <dl>
            <div><dt>State</dt><dd>{controller.validation.valid ? 'VALID' : 'INVALID'}</dd></div>
            <div><dt>Renderer</dt><dd>{controller.renderMetrics ? 'WEBGL' : 'STANDBY'}</dd></div>
            <div><dt>Solver</dt><dd>{controller.solverDescriptor ? `${controller.solverDescriptor.dimensions} READY` : 'UNSUPPORTED'}</dd></div>
          </dl>
        </div>

        <div className="sidebar__footer">
          <span>ENGINEERING PREVIEW</span>
          <small>Build 0.1.0</small>
        </div>
      </aside>

      {mobileOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <div className="app-frame">
        <header className="topbar">
          <div className="topbar__path">
            <button
              type="button"
              className="mobile-menu"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <span>NEXUS</span>
            <ChevronRight size={14} />
            <strong>{activeItem.label}</strong>
          </div>
          <div className="topbar__status">
            <span className="topbar__dimension">{formatDimensions(controller.puzzle.dimensions)}</span>
            <StatusBadge tone={controller.solved ? 'success' : 'info'}>
              {controller.solved ? 'SOLVED' : 'ACTIVE'}
            </StatusBadge>
            <div className="topbar__avatar" aria-label="Local workspace">NX</div>
          </div>
        </header>
        <main className="main-content">{children}</main>
      </div>
    </div>
  );
}
