import { useEffect, useMemo, useRef, useState } from 'react';
import { TOOLS_META, t, type Lang, type Theme, type ToolSlug } from '../i18n/toolsMeta';
import { IconClose, IconGrid, IconMoon, IconSearch, IconSun, ToolIcon } from './Icons';

interface CommandItem {
  id: string;
  label: string;
  hint: string;
  group: string;
  slug?: ToolSlug;
  action: () => void;
  searchBlob: string;
}

export function CommandPalette({
  open,
  onClose,
  lang,
  theme,
  onSelectTool,
  onGoHome,
  onToggleLang,
  onToggleTheme,
}: {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  theme: Theme;
  onSelectTool: (slug: ToolSlug) => void;
  onGoHome: () => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
}) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const allItems = useMemo<CommandItem[]>(() => {
    const toolItems: CommandItem[] = TOOLS_META.map((tool) => ({
      id: `tool-${tool.slug}`,
      label: `${tool.index} · ${lang === 'vi' ? tool.nameVi : tool.nameEn}`,
      hint: lang === 'vi' ? tool.shortVi : tool.shortEn,
      group:
        tool.category === 'business'
          ? t(lang, 'Kinh doanh & Tài chính', 'Business & Finance')
          : t(lang, 'Kỹ thuật & Lập trình', 'Engineering & Dev'),
      slug: tool.slug,
      action: () => {
        onSelectTool(tool.slug);
        onClose();
      },
      searchBlob: `${tool.slug} ${tool.nameVi} ${tool.nameEn} ${tool.shortVi} ${tool.shortEn} ${tool.keywords.join(' ')}`.toLowerCase(),
    }));

    const sysItems: CommandItem[] = [
      {
        id: 'sys-overview',
        label: t(lang, 'Tổng quan Bộ Công Cụ (30 Engines)', 'Suite Overview Hub (30 Engines)'),
        hint: '#/',
        group: t(lang, 'Hệ thống', 'Workspace'),
        action: () => {
          onGoHome();
          onClose();
        },
        searchBlob: 'overview hub home dashboard tong quan',
      },
      {
        id: 'sys-lang',
        label: t(lang, 'Chuyển ngôn ngữ sang English (EN)', 'Switch Language to Tiếng Việt (VI)'),
        hint: 'VI / EN',
        group: t(lang, 'Hệ thống', 'Workspace'),
        action: () => {
          onToggleLang();
          onClose();
        },
        searchBlob: 'language ngon ngu tieng viet english vi en',
      },
      {
        id: 'sys-theme',
        label:
          theme === 'dark'
            ? t(lang, 'Chuyển sang Giao diện Sáng (Light)', 'Switch to Light Alabaster Theme')
            : t(lang, 'Chuyển sang Giao diện Tối (Dark)', 'Switch to Dark Obsidian Theme'),
        hint: theme === 'dark' ? 'Light' : 'Dark',
        group: t(lang, 'Hệ thống', 'Workspace'),
        action: () => {
          onToggleTheme();
          onClose();
        },
        searchBlob: 'theme dark light giao dien sang toi',
      },
    ];

    return [...toolItems, ...sysItems];
  }, [lang, theme, onSelectTool, onGoHome, onToggleLang, onToggleTheme, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems;
    return allItems.filter((item) => item.searchBlob.includes(q));
  }, [allItems, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0,
        );
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].action();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, filtered, activeIndex, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/65 backdrop-blur-sm no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
    >
      <div
        className="w-full max-w-xl surface-panel rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 hairline-b">
          <IconSearch className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(
              lang,
              'Tìm công cụ (VD: cidr, cron, semver, csp, docker, graphql, bhxh, esop)...',
              'Jump to any of 30 engines (e.g. cidr, cron, semver, csp, docker, graphql, bhxh)...',
            )}
            className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label="Close palette"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--text-muted)]">
              {t(lang, 'Không tìm thấy lệnh phù hợp.', 'No matching tools or commands.')}
            </div>
          ) : (
            filtered.map((item, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={item.action}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-amber-500/15 text-[var(--text-primary)] border border-amber-500/30'
                      : 'border border-transparent hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 h-7 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0 text-amber-500">
                      {item.slug ? (
                        <ToolIcon slug={item.slug} className="w-4 h-4" />
                      ) : item.id === 'sys-theme' ? (
                        theme === 'dark' ? (
                          <IconSun className="w-4 h-4" />
                        ) : (
                          <IconMoon className="w-4 h-4" />
                        )
                      ) : (
                        <IconGrid className="w-4 h-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{item.label}</div>
                      <div className="text-xs text-[var(--text-muted)] truncate">{item.hint}</div>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono-num uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-muted)] shrink-0">
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between px-4 py-2 text-[11px] font-mono-num text-[var(--text-muted)] hairline-t bg-[var(--bg-elevated)]/60">
          <span>↑↓ Navigate · ↵ Open · Esc Close</span>
          <span>TVT PRO TOOLS v5.0</span>
        </div>
      </div>
    </div>
  );
}
