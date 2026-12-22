import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AppShell } from './components/AppShell';
import { DisruptionCenterView } from './components/DisruptionCenterView';
import { HistoryView } from './components/HistoryView';
import { LandingPage } from './components/LandingPage';
import { NoticesView } from './components/NoticesView';
import { OverviewView } from './components/OverviewView';
import { TimetableGrid } from './components/TimetableGrid';
import { ToastBanner, ToastMessage } from './components/ToastBanner';
import { ValidationPanel } from './components/ValidationPanel';
import { validateSchedule } from './engine/conflictValidator';
import {
  clearPersistedState,
  loadPersistedState,
  savePersistedState,
} from './engine/persistence';
import {
  commitRecoveryProposal,
  recordUnresolvedDisruption,
} from './engine/recoveryManager';
import { useTheme } from './hooks/useTheme';
import { AppView, PersistedState, RecoveryProposal } from './types/timetable';

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const [surface, setSurface] = useState<'landing' | 'dashboard'>(() => {
    // Allow direct deep-linking to #dashboard or keep landing as the polished public entry
    if (typeof window !== 'undefined' && window.location.hash === '#dashboard') {
      return 'dashboard';
    }
    return 'landing';
  });
  const [state, setState] = useState<PersistedState>(() => loadPersistedState());
  const [activeView, setActiveView] = useState<AppView>('overview');
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [timetableViewMode, setTimetableViewMode] = useState<'original' | 'target'>('target');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Sync URL hash subtly so refresh keeps user on dashboard if they launched it
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (surface === 'dashboard' && window.location.hash !== '#dashboard') {
      window.history.replaceState(null, '', '#dashboard');
    } else if (surface === 'landing' && window.location.hash === '#dashboard') {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [surface]);

  // Persist every approved timetable mutation to localStorage immediately
  useEffect(() => {
    savePersistedState(state);
  }, [state]);

  // Auto-dismiss toasts
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const currentValidation = useMemo(
    () =>
      validateSchedule(
        state.currentTimetable,
        state.activeDisruptions,
        state.originalTimetable
      ),
    [state.currentTimetable, state.activeDisruptions, state.originalTimetable]
  );

  const modifiedCount = state.currentTimetable.filter((e) => e.modified).length;

  const showToast = (tone: ToastMessage['tone'], title: string, description?: string) => {
    setToast({ id: `${Date.now()}-${Math.random()}`, tone, title, description });
  };

  const handleLaunchDashboard = (initialPrompt?: string) => {
    if (initialPrompt) {
      setPendingPrompt(initialPrompt);
      setActiveView('disruptions');
    } else {
      setActiveView('overview');
    }
    setSurface('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickReport = (text: string) => {
    setPendingPrompt(text);
    setActiveView('disruptions');
  };

  const handleApplyProposal = (proposal: RecoveryProposal) => {
    const result = commitRecoveryProposal(state, proposal);
    if (!result.committed) {
      showToast('warning', 'Commit Rejected', result.error);
      return;
    }
    setState(result.nextState);
    setTimetableViewMode('target');
    showToast(
      'success',
      proposal.changes.length > 0 ? 'Timetable Updated' : 'Outage Recorded',
      proposal.changes.length > 0
        ? `Applied ${proposal.changes.length} validated change${proposal.changes.length === 1 ? '' : 's'} & generated student notices.`
        : 'Reserve resource marked unavailable. All lectures remain conflict-free.'
    );
  };

  const handleLogNoSolution = (proposal: RecoveryProposal) => {
    setState((prev) => recordUnresolvedDisruption(prev, proposal));
    showToast(
      'warning',
      'Unresolved Disruption Logged',
      'No invalid changes were applied to the live timetable.'
    );
  };

  const handleReset = () => {
    const fresh = clearPersistedState();
    setState(fresh);
    setPendingPrompt(null);
    setTimetableViewMode('target');
    showToast(
      'info',
      'Timetable Reset',
      'Restored official AIgnite 2026 sample timetable and cleared recovery logs.'
    );
  };

  return (
    <AnimatePresence mode="wait">
      {surface === 'landing' ? (
        <motion.div
          key="landing-surface"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.25 }}
        >
          <LandingPage
            theme={theme}
            onToggleTheme={toggleTheme}
            onLaunchDashboard={handleLaunchDashboard}
          />
        </motion.div>
      ) : (
        <motion.div
          key="dashboard-surface"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          <AppShell
            activeView={activeView}
            onNavigate={setActiveView}
            onBackToLanding={() => {
              setSurface('landing');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            theme={theme}
            onToggleTheme={toggleTheme}
            validationPassed={currentValidation.valid}
            validationErrorCount={currentValidation.errorCount}
            activeDisruptionCount={state.activeDisruptions.length}
            historyCount={state.recoveryHistory.length}
            noticeCount={state.notices.length}
            modifiedCount={modifiedCount}
            onReset={handleReset}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={activeView}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
              >
                {activeView === 'overview' && (
                  <OverviewView
                    state={state}
                    validation={currentValidation}
                    theme={theme}
                    onQuickReport={handleQuickReport}
                    onNavigate={setActiveView}
                  />
                )}

                {activeView === 'timetable' && (
                  <div className="space-y-6">
                    <section className="cr-card rounded-2xl p-4 sm:p-6">
                      <div className="mb-4">
                        <h2 className="text-base font-semibold text-ink-primary sm:text-lg">
                          Live Academic Timetable
                        </h2>
                        <p className="mt-1 text-xs leading-relaxed text-ink-secondary sm:text-sm">
                          Toggle between Original and Current to watch recovered lectures transition
                          smoothly into their validated slots.
                        </p>
                      </div>

                      <TimetableGrid
                        entries={
                          timetableViewMode === 'original'
                            ? state.originalTimetable
                            : state.currentTimetable
                        }
                        baselineEntries={state.originalTimetable}
                        layoutNamespace="live-main"
                        showFilters
                        toggleModes={{
                          active: timetableViewMode,
                          targetLabel: `Current (${modifiedCount} changed)`,
                          onChange: setTimetableViewMode,
                        }}
                      />

                      <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-border-subtle pt-3 text-xs text-ink-muted">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 rounded-sm border border-border-strong bg-surface"
                            aria-hidden="true"
                          />
                          Original schedule
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 rounded-sm border border-green-border bg-green-soft"
                            aria-hidden="true"
                          />
                          Modified &amp; validated
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 rounded-sm border border-amber-border bg-amber-soft"
                            aria-hidden="true"
                          />
                          Impacted (in preview)
                        </span>
                      </div>
                    </section>

                    <ValidationPanel
                      report={currentValidation}
                      title="Live Schedule Conflict Validator"
                      currentTimetable={state.currentTimetable}
                      activeDisruptions={state.activeDisruptions}
                      baselineTimetable={state.originalTimetable}
                      allowStressTest
                    />
                  </div>
                )}

                {activeView === 'disruptions' && (
                  <DisruptionCenterView
                    state={state}
                    initialPrompt={pendingPrompt}
                    onConsumeInitialPrompt={() => setPendingPrompt(null)}
                    onApplyProposal={handleApplyProposal}
                    onLogNoSolution={handleLogNoSolution}
                    onNavigate={setActiveView}
                  />
                )}

                {activeView === 'history' && (
                  <HistoryView records={state.recoveryHistory} onNavigate={setActiveView} />
                )}

                {activeView === 'notices' && (
                  <NoticesView
                    notices={state.notices}
                    onNavigate={setActiveView}
                    onCopied={(msg) => showToast('success', 'Copied to Clipboard', msg)}
                  />
                )}
              </motion.div>
            </AnimatePresence>

            <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
          </AppShell>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
