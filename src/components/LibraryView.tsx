import { useMemo, useState } from 'react';
import { ArrowUpRight, Download, Search, Trash2 } from 'lucide-react';
import { countWords, downloadJsonFile } from '../lib/validators';
import type { SavedSession, WorkflowMode } from '../types/repurpose';
import { CopyButton } from './CopyButton';

interface LibraryViewProps {
  sessions: SavedSession[];
  onOpenSession: (session: SavedSession) => void;
  onDeleteSession: (id: string) => void;
  onGoToStudio: () => void;
}

function formatDateLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recent';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function LibraryView({
  sessions,
  onOpenSession,
  onDeleteSession,
  onGoToStudio,
}: LibraryViewProps) {
  const [query, setQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | WorkflowMode>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sessions.filter((s) => {
      if (modeFilter !== 'all' && s.mode !== modeFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.targetAudience.toLowerCase().includes(q) ||
        s.sourceContent.toLowerCase().includes(q)
      );
    });
  }, [sessions, query, modeFilter]);

  return (
    <section className="max-w-[1160px] mx-auto px-5 sm:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-rule pb-6">
        <div>
          <h1 className="font-editorial text-3xl font-semibold tracking-tight text-ink">
            Session Library
          </h1>
          <p className="mt-2 text-sm text-ink-secondary max-w-[60ch]">
            Extracted angles and generated asset bundles saved in your browser for quick reuse or JSON export.
          </p>
        </div>
        <span className="font-mono tabular-nums text-xs text-ink-muted shrink-0">
          {sessions.length} saved {sessions.length === 1 ? 'session' : 'sessions'}
        </span>
      </div>

      {sessions.length === 0 ? (
        <div className="bg-surface border border-rule rounded-xl p-10 text-center max-w-xl mx-auto">
          <h2 className="font-editorial text-xl font-semibold text-ink">
            No saved sessions yet
          </h2>
          <p className="mt-2 text-sm text-ink-secondary">
            Extract content angles or generate a platform bundle in the Studio. Completed runs are automatically archived here.
          </p>
          <button
            type="button"
            onClick={onGoToStudio}
            className="mt-6 px-5 py-2.5 text-sm font-medium bg-accent text-white rounded-md hover:bg-accent-hover transition-colors cursor-pointer"
          >
            Open Studio
          </button>
        </div>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <Search
                className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title, audience, or source text..."
                className="w-full pl-9 pr-4 py-2 text-sm bg-surface border border-rule rounded-md text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>

            <div className="inline-flex items-center p-1 bg-surface-subtle rounded-lg border border-rule self-start">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'angle-first', label: 'Angle-First' },
                  { id: 'direct', label: 'Direct Engine' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setModeFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    modeFilter === tab.id
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="bg-surface border border-rule rounded-lg p-8 text-center">
              <p className="text-sm text-ink-secondary">
                No sessions match your current search or filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setModeFilter('all');
                }}
                className="mt-3 text-xs font-medium text-accent hover:underline cursor-pointer"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="bg-surface border border-rule rounded-xl divide-y divide-rule">
              {filtered.map((session) => {
                const exportPayload =
                  session.mode === 'angle-first'
                    ? session.angleAssets ?? { angles: session.angles ?? [] }
                    : session.directOutput ?? {};
                const hasAssets =
                  session.mode === 'angle-first'
                    ? Boolean(session.angleAssets)
                    : Boolean(session.directOutput);
                const sourceWords = countWords(session.sourceContent);

                return (
                  <article
                    key={session.id}
                    className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-surface-subtle/50 transition-colors"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                        <span className="font-medium text-ink-secondary">
                          {session.mode === 'angle-first' ? 'Angle-First' : 'Direct Engine'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDateLabel(session.createdAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{sourceWords} source words</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {hasAssets ? 'Assets ready' : `${session.angles?.length ?? 0} angles saved`}
                        </span>
                      </div>

                      <h3 className="font-editorial text-lg font-semibold text-ink leading-snug truncate">
                        {session.title}
                      </h3>

                      <p className="text-xs text-ink-secondary truncate">
                        Audience: {session.targetAudience}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenSession(session)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-ink text-white rounded-md hover:bg-ink-secondary transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <span>Open</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>

                      <CopyButton
                        text={JSON.stringify(exportPayload, null, 2)}
                        label="Copy JSON"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          downloadJsonFile(
                            exportPayload,
                            `distill-press-${session.mode}-${session.id.slice(0, 8)}.json`
                          )
                        }
                        aria-label={`Download JSON for ${session.title}`}
                        className="inline-flex items-center justify-center p-2 text-ink-secondary hover:text-ink bg-surface border border-rule hover:border-rule-strong rounded-md transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteSession(session.id)}
                        aria-label={`Delete ${session.title}`}
                        className="inline-flex items-center justify-center p-2 text-ink-muted hover:text-fail bg-surface border border-rule hover:border-fail/40 rounded-md transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
