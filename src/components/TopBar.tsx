import type { AppView } from '../types/repurpose';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onNewBrief: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'studio', label: 'Studio' },
  { id: 'library', label: 'Library' },
  { id: 'rules', label: 'Rules' },
  { id: 'json', label: 'JSON' },
];

export function TopBar({ activeView, onNavigate, onNewBrief }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur-sm border-b border-rule">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('studio')}
          className="font-editorial text-xl font-semibold tracking-tight text-ink whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          Distill Press
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-5 sm:gap-7 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer border-b-2 focus-visible:outline-2 focus-visible:outline-offset-4 ${
                  isActive
                    ? 'text-ink border-accent'
                    : 'text-ink-muted border-transparent hover:text-ink hover:border-rule-strong'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onNewBrief}
            className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-ink rounded-md hover:bg-ink-secondary transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            New Brief
          </button>
        </div>
      </div>
    </header>
  );
}
