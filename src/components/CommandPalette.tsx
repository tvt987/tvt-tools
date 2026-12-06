import { startTransition, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { TOOLS_META, t, type Lang, type Theme, type ToolSlug } from '../i18n/toolsMeta';
import {
  buildToolPaletteEntry,
  filterAndRankPaletteEntries,
  PALETTE_QUICK_TAGS,
  stepPaletteIndex,
  type PaletteCategoryFilter,
  type PaletteEntry,
} from '../engines/v6/commandPaletteEngine';
import {
  IconClose,
  IconGrid,
  IconMoon,
  IconSearch,
  IconStar,
  IconSun,
  ToolIcon,
} from './Icons';

interface ExecutablePaletteEntry extends PaletteEntry {
  action: () => void;
}

const CATEGORY_CYCLE: readonly PaletteCategoryFilter[] = [
  'all',
  'engineering',
  'business',
  'pinned',
];

export function CommandPalette({
  open,
  onClose,
  lang,
  theme,
  pinnedSlugs,
  recentSlugs,
  onTogglePin,
  onSelectTool,
  onGoHome,
  onToggleLang,
  onToggleTheme,
}: {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  theme: Theme;
  pinnedSlugs: readonly ToolSlug[];
  recentSlugs: readonly ToolSlug[];
  onTogglePin: (slug: ToolSlug) => void;
  onSelectTool: (slug: ToolSlug) => void;
  onGoHome: () => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
}) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<PaletteCategoryFilter>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setCategoryFilter('all');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 20);
    }
  }, [open]);

  const engineeringCount = useMemo(
    () => TOOLS_META.filter((item) => item.category === 'engineering').length,
    [],
  );
  const businessCount = useMemo(
    () => TOOLS_META.filter((item) => item.category === 'business').length,
    [],
  );

  const allEntries = useMemo<ExecutablePaletteEntry[]>(() => {
    const toolEntries: ExecutablePaletteEntry[] = TOOLS_META.map((tool) => ({
      ...buildToolPaletteEntry(tool, lang),
      action: () => {
        onSelectTool(tool.slug);
        onClose();
      },
    }));

    const sysEntries: ExecutablePaletteEntry[] = [
      {
        id: 'sys-overview',
        label: t(lang, 'Tổng quan Bộ Công Cụ (38 Engines)', 'Suite Overview Hub (38 Engines)'),
        hint: '#/',
        group: t(lang, 'Hệ thống', 'Workspace'),
        badges: ['HUB'],
        keywords: ['overview', 'hub', 'home', 'dashboard', 'tong quan'],
        searchFields: ['overview', 'hub', 'home', 'dashboard', 'tong quan', '38 engines'],
        action: () => {
          onGoHome();
          onClose();
        },
      },
      {
        id: 'sys-lang',
        label: t(lang, 'Chuyển ngôn ngữ sang English (EN)', 'Switch Language to Tiếng Việt (VI)'),
        hint: 'Shortcut: L',
        group: t(lang, 'Hệ thống', 'Workspace'),
        badges: ['VI / EN'],
        keywords: ['language', 'ngon ngu', 'tieng viet', 'english', 'vi', 'en'],
        searchFields: ['language', 'ngon ngu', 'tieng viet', 'english', 'vi', 'en', 'toggle'],
        action: () => {
          onToggleLang();
          onClose();
        },
      },
      {
        id: 'sys-theme',
        label:
          theme === 'dark'
            ? t(lang, 'Chuyển sang Giao diện Sáng (Daylight)', 'Switch to Light Daylight Theme')
            : t(lang, 'Chuyển sang Giao diện Tối (Obsidian)', 'Switch to Dark Obsidian Theme'),
        hint: 'Shortcut: T',
        group: t(lang, 'Hệ thống', 'Workspace'),
        badges: [theme === 'dark' ? 'Light' : 'Dark'],
        keywords: ['theme', 'dark', 'light', 'giao dien', 'sang', 'toi'],
        searchFields: ['theme', 'dark', 'light', 'giao dien', 'sang', 'toi', 'obsidian', 'daylight'],
        action: () => {
          onToggleTheme();
          onClose();
        },
      },
    ];

    return [...toolEntries, ...sysEntries];
  }, [lang, theme, onSelectTool, onGoHome, onToggleLang, onToggleTheme, onClose]);

  const deferredQuery = useDeferredValue(query);

  const ranked = useMemo(
    () =>
      filterAndRankPaletteEntries(
        allEntries,
        deferredQuery,
        categoryFilter,
        pinnedSlugs,
        recentSlugs,
      ),
    [allEntries, deferredQuery, categoryFilter, pinnedSlugs, recentSlugs],
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [deferredQuery, categoryFilter]);

  useEffect(() => {
    const el = itemRefs.current[activeIndex];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (
        e.key === 'ArrowDown' ||
        e.key === 'ArrowUp' ||
        e.key === 'Home' ||
        e.key === 'End'
      ) {
        if (e.key === 'Home' || e.key === 'End') {
          if (document.activeElement === inputRef.current && query.length > 0) return;
        }
        e.preventDefault();
        setActiveIndex((prev) => stepPaletteIndex(prev, e.key as 'ArrowDown' | 'ArrowUp' | 'Home' | 'End', ranked.length));
      } else if (e.key === 'Tab') {
        e.preventDefault();
        setCategoryFilter((prev) => {
          const idx = CATEGORY_CYCLE.indexOf(prev);
          return CATEGORY_CYCLE[(idx + 1) % CATEGORY_CYCLE.length];
        });
      } else if (e.key === 'Enter' && ranked[activeIndex]) {
        e.preventDefault();
        ranked[activeIndex].entry.action();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, ranked, activeIndex, onClose, query.length]);

  if (!open) return null;

  const toggleQuickTag = (tag: string) => {
    const lowerTag = tag.toLowerCase();
    setQuery((prev) =>
      prev.trim().toLowerCase() === lowerTag ? '' : tag,
    );
    inputRef.current?.focus({ preventScroll: true });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[8vh] sm:pt-[10vh] px-3 sm:px-4 bg-[#090b10]/82 no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      data-testid="command-palette-dialog"
    >
      <div
        className="w-full max-w-2xl surface-panel modal-enter rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3 hairline-b">
          <IconSearch className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            data-testid="command-palette-input"
            placeholder={t(
              lang,
              'Tìm mờ 38 công cụ (VD: chaos, slo, auditor, openapi, k8s, @eng, @biz)...',
              'Fuzzy search 38 engines (e.g. chaos, slo, auditor, openapi, k8s, @eng, @biz)...',
            )}
            className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <span className="hidden sm:inline font-mono-num text-[10px] text-[var(--text-muted)] shrink-0">
            {ranked.length}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label="Close palette"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        {/* Live Category & Tag Filter Bar */}
        <div className="px-3 py-2 hairline-b bg-[var(--bg-elevated)]/45 space-y-2">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter category">
            {(
              [
                ['all', t(lang, `Tất cả (${TOOLS_META.length})`, `All (${TOOLS_META.length})`)],
                ['engineering', t(lang, `Kỹ thuật (${engineeringCount})`, `Engineering (${engineeringCount})`)],
                ['business', t(lang, `Kinh doanh (${businessCount})`, `Business (${businessCount})`)],
                ['pinned', t(lang, `Đã ghim (${pinnedSlugs.length})`, `Pinned (${pinnedSlugs.length})`)],
              ] as const
            ).map(([cat, label]) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`palette-cat-${cat}`}
                  onClick={() => {
                    startTransition(() => setCategoryFilter(cat));
                    inputRef.current?.focus({ preventScroll: true });
                  }}
                  className={`px-2.5 py-1 rounded-md font-mono-num text-[11px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-amber-soft)] text-accent-amber border border-amber-600/35'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono-num text-[10px] uppercase tracking-wider text-[var(--text-muted)] mr-0.5">
              {t(lang, 'Thẻ:', 'Tags:')}
            </span>
            {PALETTE_QUICK_TAGS.map((tag) => {
              const active = query.trim().toLowerCase() === tag.toLowerCase();
              return (
                <button
                  key={tag}
                  type="button"
                  data-testid={`palette-tag-${tag.toLowerCase()}`}
                  onClick={() => toggleQuickTag(tag)}
                  className={`px-2 py-0.5 rounded font-mono-num text-[10px] font-medium transition-colors cursor-pointer border ${
                    active
                      ? 'border-cyan-600/40 bg-[var(--accent-cyan-soft)] text-accent-cyan'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  #{tag}
                </button>
              );
            })}
          </div>
        </div>

        {/* Ranked Results */}
        <div
          className="max-h-[48vh] overflow-y-auto scroll-contain p-2 space-y-1"
          role="listbox"
          aria-label="Command results"
        >
          {ranked.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--text-muted)]">
              {categoryFilter === 'pinned' && pinnedSlugs.length === 0
                ? t(
                    lang,
                    'Chưa có công cụ nào được ghim. Nhấn biểu tượng ngôi sao để ghim.',
                    'No pinned favorites yet. Click any star icon to pin a tool.',
                  )
                : t(lang, 'Không tìm thấy lệnh phù hợp.', 'No matching tools or commands.')}
            </div>
          ) : (
            ranked.map(({ entry, isPinned, isRecent }, idx) => {
              const selected = idx === activeIndex;
              return (
                <div
                  key={entry.id}
                  ref={(node) => {
                    itemRefs.current[idx] = node;
                  }}
                  role="option"
                  aria-selected={selected}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg transition-colors ${
                    selected
                      ? 'bg-[var(--accent-amber-soft)] text-[var(--text-primary)] border border-amber-500/35'
                      : 'border border-transparent hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={entry.action}
                    data-testid={`palette-item-${entry.slug ?? entry.id}`}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <span
                      className={`w-7 h-7 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0 ${
                        entry.category === 'engineering'
                          ? 'text-accent-cyan'
                          : 'text-accent-amber'
                      }`}
                    >
                      {entry.slug ? (
                        <ToolIcon slug={entry.slug} className="w-4 h-4" />
                      ) : entry.id === 'sys-theme' ? (
                        theme === 'dark' ? (
                          <IconSun className="w-4 h-4" />
                        ) : (
                          <IconMoon className="w-4 h-4" />
                        )
                      ) : (
                        <IconGrid className="w-4 h-4" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-sm font-medium truncate">{entry.label}</span>
                        {isPinned && (
                          <span className="font-mono-num text-[9px] uppercase px-1.5 py-0.5 rounded bg-[var(--accent-amber-soft)] text-accent-amber shrink-0">
                            PIN
                          </span>
                        )}
                        {!isPinned && isRecent && (
                          <span className="font-mono-num text-[9px] uppercase px-1.5 py-0.5 rounded bg-[var(--accent-cyan-soft)] text-accent-cyan shrink-0">
                            RECENT
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] truncate">{entry.hint}</div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {entry.slug && (
                      <button
                        type="button"
                        onClick={() => onTogglePin(entry.slug!)}
                        aria-label={isPinned ? 'Unpin favorite tool' : 'Pin favorite tool'}
                        aria-pressed={isPinned}
                        className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                          isPinned
                            ? 'text-accent-amber bg-[var(--accent-amber-soft)]'
                            : 'text-[var(--text-muted)] hover:text-accent-amber hover:bg-[var(--bg-surface)]'
                        }`}
                      >
                        <IconStar filled={isPinned} className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <span className="hidden sm:inline text-[10px] font-mono-num uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-muted)]">
                      {entry.group}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Keyboard Hints Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-[11px] font-mono-num text-[var(--text-muted)] hairline-t bg-[var(--bg-elevated)]/60">
          <span>↑↓ Navigate · Tab Filter · ↵ Open · Esc Close</span>
          <span>TVT PRO TOOLS v9.0</span>
        </div>
      </div>
    </div>
  );
}
