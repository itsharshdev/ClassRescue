import { useMemo, useRef, useState } from 'react';
import { motion, useScroll, useSpring, useTransform } from 'motion/react';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Compass,
  History,
  Layers,
  Megaphone,
  Monitor,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Zap,
} from 'lucide-react';
import { ThemeMode } from '../hooks/useTheme';
import { analyzeDisruptionSync, commitRecoveryProposal, createInitialState } from '../engine/recoveryManager';
import { StatusBadge } from './StatusBadge';
import { ThemeToggle } from './ThemeToggle';
import { TimetableGrid } from './TimetableGrid';

interface LandingPageProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onLaunchDashboard: (initialPrompt?: string) => void;
}

type DemoScenario = 'original' | 'patil' | 'lab2' | 'both';

export function LandingPage({ theme, onToggleTheme, onLaunchDashboard }: LandingPageProps) {
  const [scenario, setScenario] = useState<DemoScenario>('both');
  const [demoView, setDemoView] = useState<'original' | 'target'>('target');
  const heroRef = useRef<HTMLDivElement>(null);

  // Subtle GPU-accelerated scroll parallax on the hero campus photo + top reading progress hairline
  const { scrollYProgress: pageProgress } = useScroll();
  const scaleX = useSpring(pageProgress, { stiffness: 320, damping: 36, restDelta: 0.001 });
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const imageY = useTransform(scrollYProgress, [0, 1], ['0%', '8%']);
  const imageScale = useTransform(scrollYProgress, [0, 1], [1, 1.04]);

  // Run the REAL scheduling engine & independent validator for the landing page demo
  const demoState = useMemo(() => {
    const base = createInitialState();
    if (scenario === 'original') {
      return {
        entries: base.originalTimetable,
        baseline: base.originalTimetable,
        summary: 'Official AIgnite 2026 baseline timetable — 4 scheduled lectures, 0 clashes.',
        valid: true,
        checksPassed: 5,
      };
    }

    const p1 = analyzeDisruptionSync('Patil sir is on leave after 11.', base);
    if (scenario === 'patil') {
      return {
        entries: p1.proposedTimetable,
        baseline: base.originalTimetable,
        summary: 'SY-B DSA (11–12) reassigned from Patil to Deshmukh, retaining Room 302.',
        valid: p1.validation.valid,
        checksPassed: p1.validation.checks.filter((c) => c.passed).length,
      };
    }

    if (scenario === 'lab2') {
      const pLab = analyzeDisruptionSync('Lab 2 PCs are down today.', base);
      return {
        entries: pLab.proposedTimetable,
        baseline: base.originalTimetable,
        summary: 'SY-A DBMS Lab shifted from 11–12 / Lab 2 to 12–1 / Lab 1 with Kulkarni.',
        valid: pLab.validation.valid,
        checksPassed: pLab.validation.checks.filter((c) => c.passed).length,
      };
    }

    // Both sequential disruptions chained cleanly
    const step1 = commitRecoveryProposal(base, p1).nextState;
    const p2 = analyzeDisruptionSync('Lab 2 PCs are down today.', step1);
    const step2 = commitRecoveryProposal(step1, p2).nextState;
    return {
      entries: step2.currentTimetable,
      baseline: base.originalTimetable,
      summary:
        'Sequential recovery: SY-B DSA → Deshmukh (11–12, Room 302) AND SY-A DBMS Lab → Kulkarni (12–1, Lab 1).',
      valid: p2.validation.valid,
      checksPassed: p2.validation.checks.filter((c) => c.passed).length,
    };
  }, [scenario]);

  const campusSrc =
    theme === 'dark' ? '/images/campus-dark.jpg' : '/images/campus-light.jpg';

  const steps = [
    {
      num: '01',
      title: 'Report in everyday English',
      body: 'Type what changed — "Patil sir is on leave after 11" or "Lab 2 PCs are down today." No complex forms or schedule IDs.',
      icon: Zap,
    },
    {
      num: '02',
      title: 'Pinpoint exact impact',
      body: 'Half-open interval overlap checks identify every affected lecture while leaving unaffected classes strictly untouched.',
      icon: Compass,
    },
    {
      num: '03',
      title: 'Solve & validate independently',
      body: 'A deterministic solver ranks free faculty and compatible rooms, then a 5-rule programmatic validator blocks any clash.',
      icon: ShieldCheck,
    },
    {
      num: '04',
      title: 'Commit atomically & notify',
      body: 'Preview the animated before/after timetable, apply conflict-free updates, and copy crisp notices for students.',
      icon: Megaphone,
    },
  ];

  const capabilities = [
    {
      icon: Layers,
      title: 'Sequential Multi-Disruption Handling',
      body: 'Chain a second or third disruption without erasing earlier approved recoveries. Repaired entries are re-checked automatically.',
    },
    {
      icon: SlidersHorizontal,
      title: 'Zero-Hallucination Constraint Solver',
      body: 'Never invents rooms or teachers. If no feasible slot exists, ClassRescue explains the exact bottleneck and suggests safe fallbacks.',
    },
    {
      icon: ClipboardCheck,
      title: 'Independent 5-Rule Verification',
      body: 'Checks teacher, class, and room clashes, lab room compatibility, and explicit availability windows before allowing any commit.',
    },
    {
      icon: History,
      title: 'Audit Trail & Local Persistence',
      body: 'Original timetables stay immutable. Approved changes, history diffs, and student notices persist reliably across browser refreshes.',
    },
  ];

  return (
    <div className="min-h-screen bg-canvas text-ink-primary transition-colors">
      {/* Sticky SaaS Navbar */}
      <header className="sticky top-0 z-40 border-b border-border-subtle bg-[var(--bg-header)] backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <a href="#top" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-brand-border bg-brand-soft text-brand-text">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <span className="block text-sm font-semibold tracking-tight text-ink-primary">
                ClassRescue
              </span>
              <span className="hidden text-[11px] text-ink-muted sm:block">
                Academic Continuity
              </span>
            </div>
          </a>

          <nav aria-label="Landing sections" className="hidden items-center gap-6 md:flex">
            <a href="#problem" className="text-sm font-medium text-ink-secondary transition-colors hover:text-ink-primary">
              The Problem
            </a>
            <a href="#how-it-works" className="text-sm font-medium text-ink-secondary transition-colors hover:text-ink-primary">
              How It Works
            </a>
            <a href="#live-demo" className="text-sm font-medium text-ink-secondary transition-colors hover:text-ink-primary">
              Live Demo
            </a>
            <a href="#capabilities" className="text-sm font-medium text-ink-secondary transition-colors hover:text-ink-primary">
              Capabilities
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <ThemeToggle theme={theme} onToggle={onToggleTheme} id="landing-theme" />
            <button
              type="button"
              onClick={() => onLaunchDashboard()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--brand-primary)] px-3 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] sm:px-4 sm:text-sm"
            >
              <span className="sm:hidden">Console</span>
              <span className="hidden sm:inline">Launch Operations Console</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
        <motion.div
          style={{ scaleX, transformOrigin: '0% 50%' }}
          className="h-[2px] w-full bg-[var(--brand-primary)]"
          aria-hidden="true"
        />
      </header>

      {/* Hero Section */}
      <section id="top" ref={heroRef} className="relative overflow-hidden border-b border-border-subtle">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-24">
          {/* Copy column */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-brand-border bg-brand-soft px-3 py-1 text-xs font-medium text-brand-text">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Deterministic Timetable Recovery • v1.0
            </div>

            <h1 className="mt-5 text-3xl font-semibold tracking-tight text-ink-primary sm:text-4xl lg:text-5xl lg:leading-[1.12]">
              When the timetable breaks,{' '}
              <span className="text-brand-text">learning shouldn&apos;t stop.</span>
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-secondary">
              ClassRescue helps college timetable coordinators resolve faculty absences and
              laboratory outages in seconds — with mathematically validated replacements,
              sequential disruption handling, and instant student notices.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => onLaunchDashboard()}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[var(--brand-hover)]"
              >
                Launch Operations Console
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <a
                href="#live-demo"
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-border-strong bg-surface px-5 text-sm font-medium text-ink-primary transition-colors hover:bg-surface-muted"
              >
                Try Interactive Recovery Demo
              </a>
            </div>

            <dl className="mt-8 grid max-w-lg grid-cols-3 gap-4 border-t border-border-subtle pt-6">
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                  Validation
                </dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-ink-primary tabular-nums">
                  5 Rules
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                  Clashes Allowed
                </dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-green-text tabular-nums">
                  Zero
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                  Offline Ready
                </dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-ink-primary tabular-nums">
                  100%
                </dd>
              </div>
            </dl>
          </motion.div>

          {/* Editorial Campus Photo + Subtle Floating Status Card */}
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="relative lg:col-span-6"
          >
            <div className="relative overflow-hidden rounded-2xl border border-border-strong bg-surface-elevated shadow-[var(--shadow-elevated)]">
              <div className="aspect-[16/10] w-full overflow-hidden">
                <motion.img
                  key={campusSrc}
                  src={campusSrc}
                  alt={
                    theme === 'dark'
                      ? 'Modern university engineering campus at blue-hour dusk'
                      : 'Modern university engineering campus in morning daylight'
                  }
                  style={{ y: imageY, scale: imageScale }}
                  initial={{ opacity: 0.6 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.35 }}
                  className="h-full w-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              </div>

              {/* Clean restrained caption strip inside the frame (zero floating clutter) */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle bg-surface/95 px-4 py-3 backdrop-blur-md">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-green-soft text-green-text">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-ink-primary">
                      Schedule Integrity Verified
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      Teacher, class, room &amp; lab checks active
                    </p>
                  </div>
                </div>
                <StatusBadge tone="brand">AIgnite 2026 Dataset</StatusBadge>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Problem Section */}
      <section id="problem" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 'some' }}
          transition={{ duration: 0.4 }}
          className="max-w-2xl"
        >
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-text">
            Why Spreadsheets Break Under Pressure
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink-primary sm:text-3xl">
            One sudden absence creates a chain reaction across every classroom.
          </h2>
        </motion.div>

        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
          {[
            {
              icon: Clock,
              title: 'Morning Scramble',
              body: 'When a faculty member calls in sick at 10:45 AM, coordinators juggle phone calls, WhatsApp threads, and static PDFs trying to find who is actually free.',
            },
            {
              icon: CalendarClock,
              title: 'Hidden Double-Bookings',
              body: 'Manually moving a DBMS Lab into an alternate slot often collides with another division, books a classroom instead of a lab, or overloads an adjacent teacher.',
            },
            {
              icon: Monitor,
              title: 'Delayed Student Notices',
              body: 'Even after a substitution is arranged, divisions arrive at the wrong room or empty lab because clear announcements go out too late.',
            },
          ].map((item, i) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 'some' }}
                transition={{ delay: i * 0.06, duration: 0.35 }}
                className="cr-card rounded-2xl p-6"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border-subtle bg-brand-soft text-brand-text">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-ink-primary">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{item.body}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* How It Works — 4 steps */}
      <section id="how-it-works" className="border-y border-border-subtle bg-surface-muted/60">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-widest text-brand-text">
                How ClassRescue Works
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink-primary sm:text-3xl">
                From disruption to verified schedule in four calm steps.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onLaunchDashboard('Patil sir is on leave after 11.')}
              className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-brand-text hover:underline sm:self-auto"
            >
              Run Step 1 in Dashboard
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, i) => {
              const Icon = step.icon;
              return (
                <motion.div
                  key={step.num}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 'some' }}
                  transition={{ delay: i * 0.06, duration: 0.35 }}
                  className="cr-card flex flex-col rounded-2xl p-5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-brand-text">
                      STEP {step.num}
                    </span>
                    <Icon className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-ink-primary">{step.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-ink-secondary">{step.body}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Interactive Live Recovery Demo right on the Landing Page */}
      <section id="live-demo" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="cr-card overflow-hidden rounded-2xl p-5 sm:p-7">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-brand-text">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Live Engine Demonstration
              </div>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink-primary">
                Watch the timetable recover in real time.
              </h2>
              <p className="mt-1.5 text-sm text-ink-secondary">
                Select a disruption scenario below and toggle between{' '}
                <strong className="font-semibold text-ink-primary">Original</strong> and{' '}
                <strong className="font-semibold text-ink-primary">Recovered</strong> to see
                lectures smoothly relocate using the real scheduling engine.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'patil', label: '1. Patil Leave' },
                  { id: 'lab2', label: '2. Lab 2 Down' },
                  { id: 'both', label: 'Both Chained' },
                ] as const
              ).map((s) => {
                const active = scenario === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setScenario(s.id);
                      setDemoView('target');
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-brand-border bg-brand-soft text-brand-text'
                        : 'border-border-subtle bg-surface-muted text-ink-secondary hover:border-border-strong hover:text-ink-primary'
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-6">
            <TimetableGrid
              entries={demoView === 'original' ? demoState.baseline : demoState.entries}
              baselineEntries={demoState.baseline}
              layoutNamespace="landing-demo"
              toggleModes={{
                active: demoView,
                targetLabel: 'Recovered',
                onChange: setDemoView,
              }}
            />
          </div>

          <div className="mt-5 flex flex-col gap-3 rounded-xl border border-border-subtle bg-surface-muted px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--green-solid)]" aria-hidden="true" />
              <p className="text-xs leading-relaxed text-ink-secondary">
                <strong className="font-semibold text-ink-primary">
                  Validator: {demoState.checksPassed}/5 Passed.
                </strong>{' '}
                {demoState.summary}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onLaunchDashboard()}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[var(--brand-primary)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-hover)]"
            >
              Open Full Control Centre
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Capabilities + Architectural Feature Pair */}
      <section id="capabilities" className="border-t border-border-subtle bg-surface-muted/50">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-brand-text">
                Built for Real Operations
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink-primary sm:text-3xl">
                AI parses language. Deterministic code protects the schedule.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
                Unlike generic chatbots that guess substitutions, ClassRescue separates language
                understanding from mathematical constraint solving — so coordinators always know
                every proposed change is safe to commit.
              </p>

              <div className="mt-6 overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]">
                <div className="aspect-[16/10] w-full overflow-hidden">
                  <img
                    src="/images/computer-lab.jpg"
                    alt="Modern university computer science laboratory interior"
                    className="h-full w-full object-cover"
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                </div>
                <div className="flex items-center justify-between px-4 py-2.5 text-[11px] text-ink-muted">
                  <span>Lab-type compatibility enforced on every practical</span>
                  <span className="font-mono text-ink-secondary">Lab 1 / Lab 2</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
              {capabilities.map((cap, i) => {
                const Icon = cap.icon;
                return (
                  <motion.div
                    key={cap.title}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 'some' }}
                    transition={{ delay: i * 0.05, duration: 0.32 }}
                    className="cr-card rounded-2xl p-5"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-brand-border bg-brand-soft text-brand-text">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 text-sm font-semibold text-ink-primary">{cap.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">{cap.body}</p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="cr-card flex flex-col items-start justify-between gap-6 rounded-2xl bg-surface p-7 sm:flex-row sm:items-center sm:p-10">
          <div className="max-w-xl">
            <h2 className="text-xl font-semibold tracking-tight text-ink-primary sm:text-2xl">
              Ready to test ClassRescue on today&apos;s timetable?
            </h2>
            <p className="mt-1.5 text-sm text-ink-secondary">
              Launch the control centre to report disruptions, run live clash simulations, and
              generate student notices.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onLaunchDashboard()}
            className="inline-flex min-h-[46px] shrink-0 items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-6 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)]"
          >
            Launch Operations Console
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="border-t border-border-subtle py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-xs text-ink-muted sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-brand-text" aria-hidden="true" />
            <span className="font-medium text-ink-secondary">ClassRescue v1.0</span>
            <span>— Academic Continuity &amp; Timetable Recovery</span>
          </div>
          <span>Built with deterministic validation • AIgnite 2026</span>
        </div>
      </footer>
    </div>
  );
}
