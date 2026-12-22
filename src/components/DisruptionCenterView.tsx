import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  HelpCircle,
  Info,
  Megaphone,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { EXAMPLE_PROMPTS, formatRoomDisplay } from '../data/officialData';
import { formatInterval } from '../engine/intervals';
import { analyzeDisruptionAsync } from '../engine/recoveryManager';
import { AppView, PersistedState, RecoveryProposal } from '../types/timetable';
import { StatusBadge } from './StatusBadge';
import { TimetableGrid } from './TimetableGrid';
import { ValidationPanel } from './ValidationPanel';

interface DisruptionCenterViewProps {
  state: PersistedState;
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
  onApplyProposal: (proposal: RecoveryProposal) => void;
  onLogNoSolution: (proposal: RecoveryProposal) => void;
  onNavigate: (view: AppView) => void;
}

const PIPELINE_STEPS = [
  'Parsing intent',
  'Mapping impact',
  'Solving constraints',
  'Validating schedule',
];

export function DisruptionCenterView({
  state,
  initialPrompt,
  onConsumeInitialPrompt,
  onApplyProposal,
  onLogNoSolution,
  onNavigate,
}: DisruptionCenterViewProps) {
  const [inputText, setInputText] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [pipelineStage, setPipelineStage] = useState(0);
  const [proposal, setProposal] = useState<RecoveryProposal | null>(null);
  const [previewMode, setPreviewMode] = useState<'original' | 'target'>('target');
  const [appliedBanner, setAppliedBanner] = useState<string | null>(null);
  const [loggedUnresolved, setLoggedUnresolved] = useState(false);
  const activeRunRef = useRef(0);

  const runAnalysis = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    const runId = ++activeRunRef.current;
    setAppliedBanner(null);
    setLoggedUnresolved(false);
    setProposal(null);
    setIsAnalyzing(true);
    setPipelineStage(0);

    const timers: number[] = [];
    PIPELINE_STEPS.forEach((_, idx) => {
      if (idx === 0) return;
      timers.push(
        window.setTimeout(() => {
          if (activeRunRef.current === runId) setPipelineStage(idx);
        }, idx * 120)
      );
    });

    const resultPromise = analyzeDisruptionAsync(trimmed, state);
    await new Promise((res) => window.setTimeout(res, 480));
    const result = await resultPromise;

    timers.forEach((t) => window.clearTimeout(t));
    if (activeRunRef.current !== runId) return;

    setProposal(result);
    setPreviewMode(result.status === 'resolved' ? 'target' : 'original');
    setIsAnalyzing(false);
  };

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim().length > 0) {
      setInputText(initialPrompt);
      void runAnalysis(initialPrompt);
      onConsumeInitialPrompt?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runAnalysis(inputText);
  };

  const handleCommit = () => {
    if (!proposal) return;
    onApplyProposal(proposal);
    setAppliedBanner(
      proposal.changes.length > 0
        ? `Committed ${proposal.changes.length} validated change${proposal.changes.length === 1 ? '' : 's'} and generated student notices.`
        : 'Logged reserve-resource disruption. Live timetable remains valid and unchanged.'
    );
    setProposal(null);
    setInputText('');
  };

  const handleRecordUnresolved = () => {
    if (!proposal) return;
    onLogNoSolution(proposal);
    setLoggedUnresolved(true);
  };

  const affectedIds = proposal?.impact.affectedEntries.map((a) => a.entry.id) ?? [];
  const modifiedCount = state.currentTimetable.filter((e) => e.modified).length;

  return (
    <div className="space-y-6">
      {/* Input Command Panel */}
      <section className="cr-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-ink-primary sm:text-lg">
              Report Timetable Disruption
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary sm:text-sm">
              Operates on the{' '}
              <strong className="font-semibold text-ink-primary">current live timetable</strong> (
              {modifiedCount} modified lecture{modifiedCount === 1 ? '' : 's'},{' '}
              {state.activeDisruptions.length} active outage
              {state.activeDisruptions.length === 1 ? '' : 's'} retained).
            </p>
          </div>
          <StatusBadge tone="brand">
            <Cpu className="h-3 w-3" aria-hidden="true" />
            {import.meta.env.VITE_AI_ENDPOINT
              ? 'Gemini + Local Fallback'
              : 'Deterministic Parser Ready'}
          </StatusBadge>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <label
            htmlFor="disruption-command-input"
            className="block text-xs font-medium text-ink-secondary"
          >
            Describe what broke in plain language
          </label>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              id="disruption-command-input"
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder='e.g. "Patil sir is on leave after 11." or "Lab 2 PCs are down today."'
              className="min-h-[48px] flex-1 rounded-xl border border-border-strong bg-[var(--bg-input)] px-4 text-sm text-ink-primary placeholder:text-ink-muted transition-colors focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-brand-border"
            />
            <button
              type="submit"
              disabled={isAnalyzing || !inputText.trim()}
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {isAnalyzing ? 'Analyzing…' : 'Analyze'}
            </button>
          </div>
        </form>

        <div className="mt-4">
          <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
            Official &amp; Edge-Case Prompts
          </p>
          <div className="flex flex-wrap gap-2">
            {EXAMPLE_PROMPTS.map((ex) => (
              <button
                key={ex.text}
                type="button"
                onClick={() => {
                  setInputText(ex.text);
                  void runAnalysis(ex.text);
                }}
                className="group inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-surface-muted px-2.5 py-1.5 text-xs text-ink-secondary transition-colors hover:border-brand-border hover:bg-brand-soft hover:text-ink-primary"
              >
                <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-ink-muted group-hover:text-brand-text">
                  {ex.tag}
                </span>
                <span>{ex.text}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Post-Apply Confirmation Banner */}
      <AnimatePresence>
        {appliedBanner && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ type: 'spring', stiffness: 400, damping: 32 }}
            className="flex flex-col gap-3 rounded-xl border border-green-border bg-green-soft p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0 text-[var(--green-solid)]"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-green-text">
                  Recovery Plan Applied Atomically
                </p>
                <p className="mt-0.5 text-xs text-ink-secondary">{appliedBanner}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('timetable')}
                className="min-h-[36px] rounded-lg border border-green-border bg-surface px-3 py-1.5 text-xs font-medium text-green-text transition-colors hover:bg-surface-muted"
              >
                View Live Timetable
              </button>
              <button
                type="button"
                onClick={() => onNavigate('notices')}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[var(--green-solid)] px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              >
                <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
                Student Notices
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Multi-Stage Analysis Pipeline */}
      <AnimatePresence mode="wait">
        {isAnalyzing && (
          <motion.section
            key="analyzing-pipeline"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            aria-label="Analyzing disruption"
            className="cr-card rounded-xl border-brand-border p-5"
          >
            <div className="flex items-center gap-3">
              <div
                className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--brand-primary)] border-t-transparent"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-brand-text">
                Running deterministic disruption recovery pipeline…
              </p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PIPELINE_STEPS.map((step, i) => {
                const done = i < pipelineStage;
                const current = i === pipelineStage;
                return (
                  <div
                    key={step}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      done
                        ? 'border-green-border bg-green-soft text-green-text'
                        : current
                        ? 'border-brand-border bg-brand-soft text-brand-text'
                        : 'border-border-subtle bg-surface-muted text-ink-muted'
                    }`}
                  >
                    <span className="font-mono text-[10px] opacity-75">0{i + 1}</span> {step}
                  </div>
                );
              })}
            </div>
          </motion.section>
        )}

        {/* Proposal Output */}
        {!isAnalyzing && proposal && (
          <motion.div
            key={proposal.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.26 }}
            className="space-y-5"
          >
            {/* Clarification Required (TEST 4) */}
            {proposal.status === 'needs_clarification' && (
              <section className="rounded-xl border border-amber-border bg-amber-soft p-5">
                <div className="flex items-start gap-3">
                  <HelpCircle
                    className="mt-0.5 h-6 w-6 shrink-0 text-[var(--amber-solid)]"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <StatusBadge tone="amber" dot>
                      Clarification Needed
                    </StatusBadge>
                    <h3 className="mt-2 text-base font-semibold text-ink-primary">
                      We need a bit more detail before modifying the timetable
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-amber-text">
                      {proposal.disruption.clarificationQuestion}
                    </p>
                    {proposal.disruption.suggestions &&
                      proposal.disruption.suggestions.length > 0 && (
                        <div className="mt-4 flex flex-wrap gap-2">
                          {proposal.disruption.suggestions.map((s) => (
                            <button
                              key={s}
                              type="button"
                              onClick={() => {
                                setInputText(s);
                                void runAnalysis(s);
                              }}
                              className="rounded-lg border border-amber-border bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary transition-colors hover:bg-surface-muted"
                            >
                              {s}
                            </button>
                          ))}
                        </div>
                      )}
                  </div>
                </div>
              </section>
            )}

            {proposal.status !== 'needs_clarification' && (
              <>
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  {/* Structured Interpretation */}
                  <section className="cr-card rounded-2xl p-5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-ink-primary">
                        Structured Interpretation
                      </h3>
                      <StatusBadge
                        tone={proposal.disruption.confidence === 'high' ? 'green' : 'amber'}
                      >
                        {proposal.disruption.source === 'gemini_api'
                          ? 'Gemini JSON'
                          : 'Local Parser'}{' '}
                        • {proposal.disruption.confidence}
                      </StatusBadge>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                      {proposal.disruption.summary}
                    </p>
                    <div className="mt-3 space-y-2">
                      {proposal.disruption.targets.map((t, i) => (
                        <div
                          key={`${t.resourceName}-${i}`}
                          className="grid grid-cols-2 gap-2 rounded-lg border border-border-subtle bg-surface-muted p-3 text-xs sm:grid-cols-4"
                        >
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-ink-muted">
                              Resource
                            </p>
                            <p className="mt-0.5 font-semibold text-ink-primary">
                              {t.resourceType === 'room'
                                ? formatRoomDisplay(t.resourceName)
                                : t.resourceName}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-ink-muted">
                              Type
                            </p>
                            <p className="mt-0.5 font-medium capitalize text-ink-secondary">
                              {t.resourceType}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-ink-muted">
                              Reason
                            </p>
                            <p className="mt-0.5 font-medium capitalize text-amber-text">
                              {t.disruptionType.replace('_', ' ')}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-ink-muted">
                              Window
                            </p>
                            <p className="mt-0.5 font-mono font-semibold text-brand-text tabular-nums">
                              {formatInterval(t.interval)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Impact Analysis */}
                  <section className="cr-card rounded-2xl p-5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-ink-primary">Impact Analysis</h3>
                      <StatusBadge
                        tone={proposal.impact.affectedCount > 0 ? 'amber' : 'green'}
                        dot
                      >
                        {proposal.impact.affectedCount} of {proposal.impact.totalEntries} Affected
                      </StatusBadge>
                    </div>

                    {proposal.impact.affectedEntries.length === 0 ? (
                      <div className="mt-3 rounded-lg border border-brand-border bg-brand-soft p-3.5 text-xs leading-relaxed text-brand-text">
                        <div className="flex items-start gap-2">
                          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>
                            {proposal.impact.notes[0] ??
                              'No currently scheduled lectures overlap this disruption.'}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-3 space-y-2">
                        {proposal.impact.affectedEntries.map((item) => (
                          <div
                            key={item.entry.id}
                            className="rounded-lg border border-amber-border bg-amber-soft p-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-amber-text">
                                {item.entry.className} • {item.entry.subject}
                              </span>
                              <span className="font-mono text-[11px] font-medium text-amber-text tabular-nums">
                                {formatInterval({
                                  start: item.entry.start,
                                  end: item.entry.end,
                                })}{' '}
                                • {item.entry.faculty} • {formatRoomDisplay(item.entry.room)}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] leading-relaxed text-ink-secondary">
                              {item.reason}
                            </p>
                          </div>
                        ))}
                        <p className="pt-1 text-[11px] text-ink-muted">
                          Unaffected intact ({proposal.impact.unaffectedEntries.length}):{' '}
                          {proposal.impact.unaffectedEntries
                            .map(
                              (e) =>
                                `${e.className} ${e.subject} (${formatInterval({
                                  start: e.start,
                                  end: e.end,
                                })})`
                            )
                            .join(', ')}
                        </p>
                      </div>
                    )}
                  </section>
                </div>

                {/* No Solution Honest Diagnosis (TEST 5) */}
                {proposal.status === 'no_solution' && (
                  <section className="rounded-2xl border border-red-border bg-red-soft p-5">
                    <div className="flex items-start gap-3">
                      <XCircle
                        className="mt-0.5 h-6 w-6 shrink-0 text-[var(--red-solid)]"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <StatusBadge tone="red" dot>
                          No Valid Solution Found
                        </StatusBadge>
                        <h3 className="mt-2 text-base font-semibold text-ink-primary">
                          Cannot auto-recover without violating scheduling constraints
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-red-text">
                          {proposal.summary}
                        </p>

                        <div className="mt-4 space-y-3">
                          {proposal.bottlenecks.map((b) => (
                            <div
                              key={b.entryId}
                              className="rounded-lg border border-red-border bg-surface p-3.5 text-xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="font-semibold text-ink-primary">
                                  {b.className} • {b.subject} ({b.sessionType})
                                </p>
                                <span className="font-mono text-[11px] text-red-text tabular-nums">
                                  {b.originalSlot}
                                </span>
                              </div>
                              <ul className="mt-2 space-y-1 text-red-text">
                                {b.reasons.map((r) => (
                                  <li key={r} className="flex items-start gap-1.5">
                                    <AlertCircle
                                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span>{r}</span>
                                  </li>
                                ))}
                              </ul>
                              <p className="mt-2.5 border-t border-border-subtle pt-2 text-ink-secondary">
                                <strong className="text-brand-text">Suggested Fallback:</strong>{' '}
                                {b.suggestedFallback}
                              </p>
                            </div>
                          ))}
                        </div>

                        <div className="mt-4 flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={loggedUnresolved}
                            onClick={handleRecordUnresolved}
                            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[var(--red-solid)] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-default disabled:opacity-65"
                          >
                            {loggedUnresolved
                              ? 'Logged to Recovery History'
                              : 'Log Unresolved Disruption'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setProposal(null)}
                            className="min-h-[40px] rounded-lg border border-border-strong bg-surface px-4 py-2 text-xs font-medium text-ink-primary hover:bg-surface-muted"
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>
                    </div>
                  </section>
                )}

                {/* Resolved Plan */}
                {(proposal.status === 'resolved' || proposal.status === 'no_changes_needed') && (
                  <>
                    {proposal.changes.length > 0 && (
                      <section className="cr-card rounded-2xl border-green-border p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <ShieldCheck
                              className="h-5 w-5 text-[var(--green-solid)]"
                              aria-hidden="true"
                            />
                            <h3 className="text-sm font-semibold text-ink-primary">
                              Recommended Recovery Plan
                            </h3>
                          </div>
                          <StatusBadge tone="green" dot>
                            Validated &amp; Conflict-Free
                          </StatusBadge>
                        </div>

                        <div className="mt-4 space-y-3">
                          {proposal.changes.map((change) => (
                            <div
                              key={change.entryId}
                              className="rounded-xl border border-border-subtle bg-surface-muted p-4"
                            >
                              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="rounded bg-brand-soft px-1.5 py-0.5 font-mono text-[11px] font-semibold text-brand-text">
                                      {change.className}
                                    </span>
                                    <span className="text-sm font-semibold text-ink-primary">
                                      {change.subject}
                                    </span>
                                    {change.isRepairOfPreviousChange && (
                                      <StatusBadge tone="amber">
                                        Repair of Prior Change
                                      </StatusBadge>
                                    )}
                                  </div>

                                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                                    <span className="rounded border border-border-subtle bg-surface px-2.5 py-1 font-mono text-ink-muted line-through tabular-nums">
                                      {formatInterval(change.before)} • {change.before.faculty} •{' '}
                                      {formatRoomDisplay(change.before.room)}
                                    </span>
                                    <ArrowRight
                                      className="h-3.5 w-3.5 text-[var(--green-solid)]"
                                      aria-hidden="true"
                                    />
                                    <span className="rounded border border-green-border bg-green-soft px-2.5 py-1 font-mono font-semibold text-green-text tabular-nums">
                                      {formatInterval(change.after)} • {change.after.faculty} •{' '}
                                      {formatRoomDisplay(change.after.room)}
                                    </span>
                                  </div>
                                </div>

                                <div className="shrink-0 text-left sm:text-right">
                                  <span className="text-[10px] uppercase tracking-wider text-ink-muted">
                                    Match Score
                                  </span>
                                  <p className="font-mono text-lg font-semibold text-green-text tabular-nums">
                                    {change.score}
                                  </p>
                                </div>
                              </div>

                              <ul className="mt-3 grid grid-cols-1 gap-1.5 border-t border-border-subtle pt-3 sm:grid-cols-2">
                                {change.rationale.map((line) => (
                                  <li
                                    key={line}
                                    className="flex items-start gap-1.5 text-[11px] text-ink-secondary"
                                  >
                                    <CheckCircle2
                                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--green-solid)]"
                                      aria-hidden="true"
                                    />
                                    <span>{line}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>

                        {proposal.alternatives.length > 0 && (
                          <div className="mt-4 border-t border-border-subtle pt-3">
                            <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                              Other Valid Lower-Ranked Candidates
                            </p>
                            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                              {proposal.alternatives.map((alt) => (
                                <div
                                  key={alt.label}
                                  className="flex items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface-muted px-3 py-2 text-xs"
                                >
                                  <span className="font-mono text-ink-secondary tabular-nums">
                                    {alt.label}
                                  </span>
                                  <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                                    score {alt.score}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </section>
                    )}

                    {/* Animated Before/After Timetable Preview */}
                    <section className="cr-card rounded-2xl p-5">
                      <div className="mb-3">
                        <h3 className="text-sm font-semibold text-ink-primary">
                          Before &amp; After Schedule Preview
                        </h3>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          Toggle between Original and Proposed to watch moved sessions transition
                          smoothly into their new slots.
                        </p>
                      </div>

                      <TimetableGrid
                        entries={
                          previewMode === 'original'
                            ? state.currentTimetable
                            : proposal.proposedTimetable
                        }
                        baselineEntries={state.currentTimetable}
                        affectedIds={previewMode === 'original' ? affectedIds : []}
                        layoutNamespace="preview"
                        toggleModes={{
                          active: previewMode,
                          targetLabel: 'Proposed',
                          onChange: setPreviewMode,
                        }}
                      />
                    </section>

                    {/* Independent Validation */}
                    <ValidationPanel
                      report={proposal.validation}
                      title="Proposed Schedule Validation"
                    />

                    {/* Atomic Approve & Apply */}
                    <div className="cr-card-elevated flex flex-col gap-3 rounded-xl p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="text-xs">
                        {proposal.validation.valid ? (
                          <span className="flex items-center gap-2 font-medium text-green-text">
                            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                            All 5 conflict invariants passed. Safe to commit atomically.
                          </span>
                        ) : (
                          <span className="flex items-center gap-2 font-medium text-red-text">
                            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                            Validation failed. Commit is blocked.
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col-reverse gap-2 sm:flex-row">
                        <button
                          type="button"
                          onClick={() => setProposal(null)}
                          className="min-h-[42px] rounded-lg border border-border-strong bg-surface px-4 py-2 text-xs font-medium text-ink-primary transition-colors hover:bg-surface-muted"
                        >
                          Cancel Preview
                        </button>
                        <button
                          type="button"
                          disabled={!proposal.validation.valid}
                          onClick={handleCommit}
                          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[var(--green-solid)] px-5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          {proposal.changes.length > 0
                            ? 'Approve & Apply Changes'
                            : 'Log Outage (Keep Schedule)'}
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
