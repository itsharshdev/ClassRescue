import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  History,
  Home,
  LayoutDashboard,
  Megaphone,
  Menu,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ThemeMode } from '../hooks/useTheme';
import { AppView } from '../types/timetable';
import { ThemeToggle } from './ThemeToggle';

interface NavItem {
  id: AppView;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
  badge?: number;
}

interface AppShellProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onBackToLanding: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  validationPassed: boolean;
  validationErrorCount: number;
  activeDisruptionCount: number;
  historyCount: number;
  noticeCount: number;
  modifiedCount: number;
  onReset: () => void;
  children: ReactNode;
}

export function AppShell({
  activeView,
  onNavigate,
  onBackToLanding,
  theme,
  onToggleTheme,
  validationPassed,
  validationErrorCount,
  activeDisruptionCount,
  historyCount,
  noticeCount,
  modifiedCount,
  onReset,
  children,
}: AppShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', shortLabel: 'Home', icon: LayoutDashboard },
    {
      id: 'timetable',
      label: 'Live Timetable',
      shortLabel: 'Schedule',
      icon: CalendarDays,
      badge: modifiedCount > 0 ? modifiedCount : undefined,
    },
    {
      id: 'disruptions',
      label: 'Disruption Center',
      shortLabel: 'Disrupt',
      icon: AlertTriangle,
      badge: activeDisruptionCount > 0 ? activeDisruptionCount : undefined,
    },
    {
      id: 'history',
      label: 'Recovery History',
      shortLabel: 'History',
      icon: History,
      badge: historyCount > 0 ? historyCount : undefined,
    },
    {
      id: 'notices',
      label: 'Student Notices',
      shortLabel: 'Notices',
      icon: Megaphone,
      badge: noticeCount > 0 ? noticeCount : undefined,
    },
  ];

  const activeMeta = navItems.find((n) => n.id === activeView) ?? navItems[0];

  const handleSelect = (view: AppView) => {
    onNavigate(view);
    setMobileMenuOpen(false);
  };

  return (
    <div className="flex min-h-screen w-full overflow-x-hidden bg-canvas text-ink-primary transition-colors">
      {/* Desktop Collapsible Sidebar */}
      <motion.aside
        layout
        initial={false}
        animate={{ width: sidebarCollapsed ? 76 : 256 }}
        transition={{ type: 'spring', stiffness: 360, damping: 34 }}
        className="sticky top-0 hidden h-screen shrink-0 flex-col border-r border-border-subtle bg-sidebar lg:flex"
      >
        {/* Brand */}
        <div className="flex h-16 items-center justify-between border-b border-border-subtle px-4">
          <button
            type="button"
            onClick={onBackToLanding}
            title="Back to ClassRescue Home"
            className="flex items-center gap-3 overflow-hidden text-left"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand-border bg-brand-soft text-brand-text">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <AnimatePresence initial={false}>
              {!sidebarCollapsed && (
                <motion.div
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -6 }}
                  transition={{ duration: 0.16 }}
                  className="min-w-0"
                >
                  <p className="truncate text-sm font-semibold tracking-tight text-ink-primary">
                    ClassRescue
                  </p>
                  <p className="truncate text-[11px] text-ink-muted">Ops Console v1.0</p>
                </motion.div>
              )}
            </AnimatePresence>
          </button>
        </div>

        {/* Nav Links */}
        <nav aria-label="Primary navigation" className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                title={sidebarCollapsed ? item.label : undefined}
                aria-current={isActive ? 'page' : undefined}
                className={`group relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                  isActive
                    ? 'text-brand-text'
                    : 'text-ink-secondary hover:bg-surface-muted hover:text-ink-primary'
                } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
              >
                {isActive && (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-lg border border-brand-border bg-brand-soft"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={`relative z-10 h-4 w-4 shrink-0 ${
                    isActive ? 'text-brand-text' : 'text-ink-muted group-hover:text-ink-primary'
                  }`}
                  aria-hidden="true"
                />
                {!sidebarCollapsed && (
                  <>
                    <span className="relative z-10 flex-1 truncate">{item.label}</span>
                    {item.badge !== undefined && (
                      <span
                        className={`relative z-10 rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                          item.id === 'disruptions'
                            ? 'bg-amber-soft text-amber-text'
                            : item.id === 'timetable'
                            ? 'bg-green-soft text-green-text'
                            : 'bg-surface-elevated text-ink-secondary'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Controls */}
        <div className="space-y-2 border-t border-border-subtle p-3">
          {!sidebarCollapsed && (
            <div className="rounded-lg border border-border-subtle bg-surface-muted px-3 py-2.5">
              <div className="flex items-center gap-2">
                <span
                  className={`h-2 w-2 rounded-full ${
                    validationPassed ? 'bg-[var(--green-solid)]' : 'bg-[var(--red-solid)]'
                  }`}
                  aria-hidden="true"
                />
                <span
                  className={`text-[11px] font-medium ${
                    validationPassed ? 'text-green-text' : 'text-red-text'
                  }`}
                >
                  {validationPassed
                    ? 'Validator: 5/5 Clear'
                    : `Validator: ${validationErrorCount} Issue${validationErrorCount === 1 ? '' : 's'}`}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-ink-muted">
                Deterministic solver + 5-rule conflict check
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={onBackToLanding}
            title="Public Home Page"
            className={`flex w-full items-center gap-2.5 rounded-lg border border-border-subtle bg-surface-muted px-3 py-2 text-xs font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary ${
              sidebarCollapsed ? 'justify-center px-0' : ''
            }`}
          >
            <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!sidebarCollapsed && <span className="truncate">Home Page</span>}
          </button>

          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            title="Reset to official sample data"
            className={`flex w-full items-center gap-2.5 rounded-lg border border-border-subtle bg-surface-muted px-3 py-2 text-xs font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary ${
              sidebarCollapsed ? 'justify-center px-0' : ''
            }`}
          >
            <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!sidebarCollapsed && <span className="truncate">Reset Data</span>}
          </button>

          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink-primary ${
              sidebarCollapsed ? 'justify-center px-0' : ''
            }`}
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Collapse Sidebar</span>
              </>
            )}
          </button>
        </div>
      </motion.aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header with Theme Toggle */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border-subtle bg-[var(--bg-header)] px-4 backdrop-blur-md lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border-subtle bg-surface text-ink-primary transition-colors hover:bg-surface-muted lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-brand-border bg-brand-soft text-brand-text lg:hidden">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-sm font-semibold tracking-tight text-ink-primary sm:text-base">
                  {activeMeta.label}
                </h1>
                <p className="hidden truncate text-xs text-ink-muted sm:block">
                  When the timetable breaks, learning shouldn&apos;t stop.
                </p>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span
              className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium md:inline-flex ${
                validationPassed
                  ? 'border-green-border bg-green-soft text-green-text'
                  : 'border-red-border bg-red-soft text-red-text'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  validationPassed ? 'bg-[var(--green-solid)]' : 'bg-[var(--red-solid)]'
                }`}
                aria-hidden="true"
              />
              {validationPassed
                ? 'Schedule Validated'
                : `${validationErrorCount} Clash${validationErrorCount === 1 ? '' : 'es'} Detected`}
            </span>
            <ThemeToggle theme={theme} onToggle={onToggleTheme} id="dashboard-theme" />
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              aria-label="Reset timetable to original official data"
              className="flex h-9 items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-2.5 text-xs font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary lg:hidden"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 pb-24 pt-5 sm:px-6 lg:pb-10 lg:pt-6">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border-subtle bg-sidebar/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <div className="grid grid-cols-5 gap-0.5 py-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-lg px-1 py-1 transition-colors ${
                  isActive ? 'text-brand-text' : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-nav-indicator"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-x-2 top-0 h-0.5 rounded-full bg-[var(--brand-primary)]"
                    aria-hidden="true"
                  />
                )}
                <div className="relative">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {item.badge !== undefined && (
                    <span
                      className={`absolute -right-2 -top-1 flex h-3.5 min-w-[14px] items-center justify-center rounded-full px-1 font-mono text-[9px] font-bold tabular-nums ${
                        item.id === 'disruptions'
                          ? 'bg-[var(--amber-solid)] text-white'
                          : 'bg-[var(--brand-primary)] text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className="truncate text-[10px] font-medium leading-none">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-40 bg-[var(--bg-overlay)] backdrop-blur-xs lg:hidden"
              aria-hidden="true"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-border-subtle bg-sidebar p-4 shadow-2xl lg:hidden"
              role="dialog"
              aria-modal="true"
              aria-label="Navigation menu"
            >
              <div className="flex items-center justify-between border-b border-border-subtle pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-brand-border bg-brand-soft text-brand-text">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-ink-primary">ClassRescue</p>
                    <p className="text-[11px] text-ink-muted">Timetable Recovery</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink-primary"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <div className="mt-4 flex-1 space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      className={`flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                        isActive
                          ? 'border border-brand-border bg-brand-soft text-brand-text'
                          : 'text-ink-secondary hover:bg-surface-muted hover:text-ink-primary'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span className="flex-1 text-left">{item.label}</span>
                      {item.badge !== undefined && (
                        <span className="rounded-full bg-surface-elevated px-2 py-0.5 font-mono text-[10px] font-semibold text-ink-secondary tabular-nums">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="space-y-2 border-t border-border-subtle pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onBackToLanding();
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-border-subtle bg-surface-muted px-3 py-2 text-xs font-medium text-ink-primary hover:bg-surface-elevated"
                >
                  <Home className="h-4 w-4" aria-hidden="true" />
                  Back to Home Page
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setConfirmResetOpen(true);
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-border-subtle bg-surface-muted px-3 py-2 text-xs font-medium text-ink-secondary hover:bg-surface-elevated"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Reset to Official Data
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Reset Confirmation Modal */}
      <AnimatePresence>
        {confirmResetOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-dialog-title"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setConfirmResetOpen(false)}
              className="fixed inset-0 bg-[var(--bg-overlay)] backdrop-blur-xs"
              aria-hidden="true"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="cr-card relative z-10 w-full max-w-md rounded-2xl p-5 shadow-[var(--shadow-elevated)]"
            >
              <h2 id="reset-dialog-title" className="text-base font-semibold text-ink-primary">
                Reset to Original Sample Data?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                This restores the official AIgnite 2026 timetable and clears all applied
                disruptions, recovery history, and generated notices from local storage.
              </p>
              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  className="min-h-[40px] rounded-lg border border-border-subtle bg-surface-muted px-4 py-2 text-sm font-medium text-ink-primary transition-colors hover:bg-surface-elevated"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onReset();
                    setConfirmResetOpen(false);
                  }}
                  className="min-h-[40px] rounded-lg bg-[var(--red-solid)] px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                >
                  Reset Timetable
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
