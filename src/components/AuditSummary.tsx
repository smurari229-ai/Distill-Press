import { AlertCircle, CheckCircle2 } from 'lucide-react';
import type { RuleCheck } from '../types/repurpose';

interface AuditSummaryProps {
  checks: RuleCheck[];
}

export function AuditSummary({ checks }: AuditSummaryProps) {
  if (checks.length === 0) return null;
  const passedCount = checks.filter((c) => c.passed).length;

  return (
    <div className="border-t border-rule pt-5 mt-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <h4 className="text-xs font-semibold text-ink tracking-wide">
          Format checks
        </h4>
        <span className="text-xs text-ink-muted font-mono tabular-nums">
          {passedCount} of {checks.length} passed
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
        {checks.map((check) => (
          <div
            key={check.id}
            className="flex items-start justify-between gap-3 py-1.5 border-b border-rule/70 last:border-b-0 sm:last:border-b"
          >
            <div className="flex items-start gap-2 min-w-0">
              {check.passed ? (
                <CheckCircle2
                  className="w-3.5 h-3.5 text-pass shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              ) : (
                <AlertCircle
                  className="w-3.5 h-3.5 text-warn shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0">
                <p className="text-xs text-ink leading-snug">
                  <span className="font-medium">{check.platform}</span>
                  <span className="text-ink-muted" aria-hidden="true"> · </span>
                  <span className="text-ink-secondary">{check.label}</span>
                </p>
              </div>
            </div>
            <span
              className={`text-[11px] font-mono tabular-nums whitespace-nowrap shrink-0 ${
                check.passed ? 'text-pass' : 'text-warn'
              }`}
            >
              {check.detail}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
