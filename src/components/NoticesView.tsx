import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Check, Copy, Megaphone } from 'lucide-react';
import { AppView, StudentNotice } from '../types/timetable';
import { StatusBadge } from './StatusBadge';

interface NoticesViewProps {
  notices: StudentNotice[];
  onNavigate: (view: AppView) => void;
  onCopied?: (msg: string) => void;
}

export function NoticesView({ notices, onNavigate, onCopied }: NoticesViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  const copyText = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }

    if (id === '__all__') {
      setCopiedAll(true);
      onCopied?.(`Copied all ${notices.length} student notices.`);
      window.setTimeout(() => setCopiedAll(false), 2000);
    } else {
      setCopiedId(id);
      onCopied?.('Notice copied to clipboard.');
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    }
  };

  if (notices.length === 0) {
    return (
      <section className="cr-card flex flex-col items-center justify-center rounded-2xl border-dashed px-6 py-16 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-border-subtle bg-surface-muted text-ink-muted">
          <Megaphone className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-ink-primary">
          No student notices generated yet
        </h2>
        <p className="mt-1.5 max-w-md text-sm text-ink-secondary">
          When you approve and apply a timetable recovery plan, ClassRescue automatically generates
          concise announcements ready to paste into WhatsApp or class portals.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('disruptions')}
          className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--brand-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--brand-hover)]"
        >
          Go to Disruption Center
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ink-primary">Student Announcements</h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            {notices.length} ready-to-share notice{notices.length === 1 ? '' : 's'} generated from
            approved changes.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            void copyText(
              notices.map((n) => n.announcementText).join('\n\n---\n\n'),
              '__all__'
            )
          }
          className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-border-subtle bg-surface px-3.5 py-1.5 text-xs font-medium text-ink-primary transition-colors hover:border-brand-border hover:bg-surface-muted"
        >
          {copiedAll ? (
            <>
              <Check className="h-3.5 w-3.5 text-[var(--green-solid)]" aria-hidden="true" />
              Copied All
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 text-brand-text" aria-hidden="true" />
              Copy All Notices
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {notices.map((notice, idx) => {
          const isCopied = copiedId === notice.id;
          return (
            <motion.article
              key={notice.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04, duration: 0.22 }}
              className="cr-card flex flex-col rounded-2xl p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-brand-soft px-2 py-0.5 font-mono text-[11px] font-semibold text-brand-text">
                    {notice.className}
                  </span>
                  <h3 className="text-sm font-semibold text-ink-primary">{notice.subject}</h3>
                </div>
                <StatusBadge tone="green" dot>
                  Ready
                </StatusBadge>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                <div className="rounded-lg border border-border-subtle bg-surface-muted p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-ink-muted">
                    Original Time
                  </p>
                  <p className="mt-0.5 font-mono text-ink-primary tabular-nums">
                    {notice.originalTiming}
                  </p>
                </div>
                <div
                  className={`rounded-lg border p-2.5 ${
                    notice.timeChanged
                      ? 'border-green-border bg-green-soft'
                      : 'border-border-subtle bg-surface-muted'
                  }`}
                >
                  <p className="text-[10px] uppercase tracking-wider text-ink-muted">
                    {notice.timeChanged ? 'New Time' : 'Time Status'}
                  </p>
                  <p
                    className={`mt-0.5 font-mono font-semibold tabular-nums ${
                      notice.timeChanged ? 'text-green-text' : 'text-ink-primary'
                    }`}
                  >
                    {notice.timeChanged ? notice.newTiming : 'Unchanged'}
                  </p>
                </div>
                <div className="rounded-lg border border-border-subtle bg-surface-muted p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-ink-muted">Faculty</p>
                  <p className="mt-0.5 font-medium text-ink-primary">
                    {notice.replacementFaculty}
                    {notice.facultyChanged && (
                      <span className="ml-1 text-[11px] text-ink-muted">
                        (replaces {notice.originalFaculty})
                      </span>
                    )}
                  </p>
                </div>
                <div className="rounded-lg border border-border-subtle bg-surface-muted p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-ink-muted">Room / Lab</p>
                  <p className="mt-0.5 font-medium text-ink-primary">
                    {notice.replacementRoom}
                    {notice.roomChanged && (
                      <span className="ml-1 text-[11px] text-ink-muted">
                        (was {notice.originalRoom})
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <pre className="mt-3 flex-1 overflow-x-auto whitespace-pre-wrap rounded-lg border border-border-subtle bg-[var(--bg-input)] p-3 font-mono text-[11px] leading-relaxed text-ink-secondary">
                {notice.announcementText}
              </pre>

              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] text-ink-muted tabular-nums">
                  {new Date(notice.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
                <button
                  type="button"
                  onClick={() => void copyText(notice.announcementText, notice.id)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white transition-colors ${
                    isCopied
                      ? 'bg-[var(--green-solid)]'
                      : 'bg-[var(--brand-primary)] hover:bg-[var(--brand-hover)]'
                  }`}
                >
                  {isCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy Notice
                    </>
                  )}
                </button>
              </div>
            </motion.article>
          );
        })}
      </div>
    </div>
  );
}
