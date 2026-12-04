import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import {
  TOOLS_META,
  getToolBySlug,
  t,
  type Lang,
  type Theme,
  type ToolCategory,
  type ToolSlug,
} from './i18n/toolsMeta';
import {
  buildShareableHash,
  buildShareableUrl,
  parseHashRoute,
  type ParsedHashRoute,
} from './engines/urlPresetState';
import {
  IconArrowRight,
  IconCheck,
  IconClose,
  IconGrid,
  IconKeyboard,
  IconLink,
  IconMenu,
  IconMoon,
  IconSearch,
  IconSun,
  ToolIcon,
} from './components/Icons';
import { SegmentedTabs } from './components/UiPrimitives';

const LiveArchWorkbenchHero = lazy(() => import('./components/LiveArchWorkbenchHero'));
const CommandPalette = lazy(() =>
  import('./components/CommandPalette').then((m) => ({ default: m.CommandPalette })),
);
const ShortcutsModal = lazy(() =>
  import('./components/ShortcutsModal').then((m) => ({ default: m.ShortcutsModal })),
);
const VietQrProTool = lazy(() =>
  import('./tools/VietQrProTool').then((m) => ({ default: m.VietQrProTool })),
);
const GrossNetVnTool = lazy(() =>
  import('./tools/GrossNetVnTool').then((m) => ({ default: m.GrossNetVnTool })),
);
const InvoiceA4Tool = lazy(() =>
  import('./tools/InvoiceA4Tool').then((m) => ({ default: m.InvoiceA4Tool })),
);
const ImageStudioTool = lazy(() =>
  import('./tools/ImageStudioTool').then((m) => ({ default: m.ImageStudioTool })),
);
const FinanceLabTool = lazy(() =>
  import('./tools/FinanceLabTool').then((m) => ({ default: m.FinanceLabTool })),
);
const FreelanceB2bTool = lazy(() =>
  import('./tools/FreelanceB2bTool').then((m) => ({ default: m.FreelanceB2bTool })),
);
const SchemaForgeTool = lazy(() =>
  import('./tools/SchemaForgeTool').then((m) => ({ default: m.SchemaForgeTool })),
);
const CryptoLabTool = lazy(() =>
  import('./tools/CryptoLabTool').then((m) => ({ default: m.CryptoLabTool })),
);
const RegexLabTool = lazy(() =>
  import('./tools/RegexLabTool').then((m) => ({ default: m.RegexLabTool })),
);
const SqlStudioTool = lazy(() =>
  import('./tools/SqlStudioTool').then((m) => ({ default: m.SqlStudioTool })),
);
const DesignTokensTool = lazy(() =>
  import('./tools/DesignTokensTool').then((m) => ({ default: m.DesignTokensTool })),
);
const ApiDiffLabTool = lazy(() =>
  import('./tools/ApiDiffLabTool').then((m) => ({ default: m.ApiDiffLabTool })),
);
const PromptGuardLintTool = lazy(() =>
  import('./tools/PromptGuardLintTool').then((m) => ({ default: m.PromptGuardLintTool })),
);
const GpuVramFinopsTool = lazy(() =>
  import('./tools/GpuVramFinopsTool').then((m) => ({ default: m.GpuVramFinopsTool })),
);
const CbamCarbonCalcTool = lazy(() =>
  import('./tools/CbamCarbonCalcTool').then((m) => ({ default: m.CbamCarbonCalcTool })),
);
const CidrSubnetVizTool = lazy(() =>
  import('./tools/CidrSubnetVizTool').then((m) => ({ default: m.CidrSubnetVizTool })),
);
const CronQuartzSimTool = lazy(() =>
  import('./tools/CronQuartzSimTool').then((m) => ({ default: m.CronQuartzSimTool })),
);
const SemverChangelogLintTool = lazy(() =>
  import('./tools/SemverChangelogLintTool').then((m) => ({ default: m.SemverChangelogLintTool })),
);
const Base64HexCodecTool = lazy(() =>
  import('./tools/Base64HexCodecTool').then((m) => ({ default: m.Base64HexCodecTool })),
);
const CspCorsBuilderTool = lazy(() =>
  import('./tools/CspCorsBuilderTool').then((m) => ({ default: m.CspCorsBuilderTool })),
);
const DockerComposeLintTool = lazy(() =>
  import('./tools/DockerComposeLintTool').then((m) => ({ default: m.DockerComposeLintTool })),
);
const GraphqlSchemaDiffTool = lazy(() =>
  import('./tools/GraphqlSchemaDiffTool').then((m) => ({ default: m.GraphqlSchemaDiffTool })),
);
const HashHmacWorkbenchTool = lazy(() =>
  import('./tools/HashHmacWorkbenchTool').then((m) => ({ default: m.HashHmacWorkbenchTool })),
);
const SaasUnitEconTool = lazy(() =>
  import('./tools/SaasUnitEconTool').then((m) => ({ default: m.SaasUnitEconTool })),
);
const CloudFinopsTcoTool = lazy(() =>
  import('./tools/CloudFinopsTcoTool').then((m) => ({ default: m.CloudFinopsTcoTool })),
);
const SlaUptimeBudgetTool = lazy(() =>
  import('./tools/SlaUptimeBudgetTool').then((m) => ({ default: m.SlaUptimeBudgetTool })),
);
const VnBhxhSi2026Tool = lazy(() =>
  import('./tools/VnBhxhSi2026Tool').then((m) => ({ default: m.VnBhxhSi2026Tool })),
);
const FxRemittanceCalcTool = lazy(() =>
  import('./tools/FxRemittanceCalcTool').then((m) => ({ default: m.FxRemittanceCalcTool })),
);
const EquityEsopModelTool = lazy(() =>
  import('./tools/EquityEsopModelTool').then((m) => ({ default: m.EquityEsopModelTool })),
);
const MeetingTzOverlapTool = lazy(() =>
  import('./tools/MeetingTzOverlapTool').then((m) => ({ default: m.MeetingTzOverlapTool })),
);

function getInitialTheme(): Theme {
  try {
    const saved = window.localStorage.getItem('tvt-tools-theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore
  }
  return 'dark';
}

function getInitialLang(): Lang {
  try {
    const saved = window.localStorage.getItem('tvt-tools-lang');
    if (saved === 'vi' || saved === 'en') return saved;
  } catch {
    // ignore
  }
  return 'vi';
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return (
    tag === 'input' ||
    tag === 'textarea' ||
    tag === 'select' ||
    target.isContentEditable
  );
}

function ToolLoadingFallback({ lang }: { lang: Lang }) {
  return (
    <div
      className="surface-panel rounded-xl p-6 space-y-4 animate-pulse"
      role="status"
      aria-live="polite"
    >
      <div className="h-5 w-40 rounded bg-[var(--bg-elevated)]" />
      <div className="h-8 w-80 max-w-full rounded bg-[var(--bg-elevated)]" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-20 rounded-lg bg-[var(--bg-elevated)]" />
        ))}
      </div>
      <div className="text-xs font-mono-num text-[var(--text-muted)]">
        {t(lang, 'Đang nạp module công cụ...', 'Loading precision engine chunk...')}
      </div>
    </div>
  );
}

export function App() {
  const [route, setRoute] = useState<ParsedHashRoute>(() => parseHashRoute());
  const [theme, setTheme] = useState<Theme>(() => getInitialTheme());
  const [lang, setLang] = useState<Lang>(() => getInitialLang());
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [hubCategory, setHubCategory] = useState<'all' | ToolCategory>('all');
  const [hubSearch, setHubSearch] = useState('');
  const [linkCopied, setLinkCopied] = useState(false);

  const activeSlug = route.slug;
  const routeParams = route.params;

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      window.localStorage.setItem('tvt-tools-theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem('tvt-tools-lang', lang);
    } catch {
      // ignore
    }
  }, [lang]);

  useEffect(() => {
    const onHash = () => {
      setRoute(parseHashRoute());
      setLinkCopied(false);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigateToTool = useCallback(
    (slug: ToolSlug, params?: Record<string, string | undefined | null>) => {
      const nextHash = buildShareableHash(slug, params);
      window.location.hash = nextHash;
      setRoute(parseHashRoute(nextHash));
      setMobileNavOpen(false);
      setLinkCopied(false);
      window.scrollTo({ top: 0, behavior: 'instant' });
    },
    [],
  );

  const navigateHome = useCallback(() => {
    window.location.hash = '#/';
    setRoute({ slug: null, params: {}, isLegacyAlias: false, canonicalHash: '#/' });
    setMobileNavOpen(false);
    setLinkCopied(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const updateRouteParams = useCallback(
    (nextParams: Record<string, string | undefined | null>) => {
      setRoute((prev) => {
        if (!prev.slug) return prev;
        const nextHash = buildShareableHash(prev.slug, nextParams);
        if (window.location.hash !== nextHash) {
          try {
            window.history.replaceState(null, '', nextHash);
          } catch {
            // ignore in restricted contexts
          }
        }
        return parseHashRoute(nextHash);
      });
    },
    [],
  );

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const toggleLang = useCallback(() => {
    setLang((prev) => (prev === 'vi' ? 'en' : 'vi'));
  }, []);

  const handleCopyShareableLink = useCallback(async () => {
    if (!activeSlug) return;
    const shareUrl = buildShareableUrl(window.location.href, activeSlug, routeParams);
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const el = document.createElement('textarea');
      el.value = shareUrl;
      el.setAttribute('readonly', 'true');
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setLinkCopied(true);
    window.setTimeout(() => setLinkCopied(false), 1800);
  }, [activeSlug, routeParams]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShortcutsOpen(false);
        setPaletteOpen((prev) => !prev);
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isEditableTarget(e.target)) return;

      if (e.key === '?') {
        e.preventDefault();
        setPaletteOpen(false);
        setShortcutsOpen((prev) => !prev);
        return;
      }

      if (e.key === 'Escape') {
        if (shortcutsOpen) {
          e.preventDefault();
          setShortcutsOpen(false);
        } else if (paletteOpen) {
          e.preventDefault();
          setPaletteOpen(false);
        } else if (mobileNavOpen) {
          e.preventDefault();
          setMobileNavOpen(false);
        } else if (activeSlug !== null) {
          e.preventDefault();
          navigateHome();
        }
        return;
      }

      if (paletteOpen || shortcutsOpen) return;

      const lower = e.key.toLowerCase();
      if (lower === 't') {
        e.preventDefault();
        toggleTheme();
      } else if (lower === 'l') {
        e.preventDefault();
        toggleLang();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSlug, mobileNavOpen, navigateHome, paletteOpen, shortcutsOpen, toggleLang, toggleTheme]);

  const activeMeta = useMemo(
    () => (activeSlug ? getToolBySlug(activeSlug) ?? null : null),
    [activeSlug],
  );

  const businessTools = useMemo(
    () => TOOLS_META.filter((item) => item.category === 'business'),
    [],
  );
  const engineeringTools = useMemo(
    () => TOOLS_META.filter((item) => item.category === 'engineering'),
    [],
  );

  const filteredHubTools = useMemo(() => {
    const q = hubSearch.trim().toLowerCase();
    return TOOLS_META.filter((tool) => {
      if (hubCategory !== 'all' && tool.category !== hubCategory) return false;
      if (!q) return true;
      const hay = `${tool.slug} ${tool.nameVi} ${tool.nameEn} ${tool.descVi} ${tool.descEn} ${tool.keywords.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [hubCategory, hubSearch]);

  const renderActiveTool = () => {
    switch (activeSlug) {
      case 'vietqr-pro': return <VietQrProTool lang={lang} />;
      case 'gross-net-vn': return <GrossNetVnTool lang={lang} />;
      case 'invoice-a4': return <InvoiceA4Tool lang={lang} />;
      case 'image-studio': return <ImageStudioTool lang={lang} />;
      case 'finance-lab': return <FinanceLabTool lang={lang} />;
      case 'freelance-b2b-calc':
        return (
          <FreelanceB2bTool
            lang={lang}
            routeParams={routeParams}
            onUpdateRouteParams={updateRouteParams}
          />
        );
      case 'schema-forge': return <SchemaForgeTool lang={lang} />;
      case 'crypto-lab': return <CryptoLabTool lang={lang} />;
      case 'regex-lab': return <RegexLabTool lang={lang} />;
      case 'sql-studio': return <SqlStudioTool lang={lang} />;
      case 'design-tokens': return <DesignTokensTool lang={lang} />;
      case 'api-diff-lab':
        return (
          <ApiDiffLabTool
            lang={lang}
            routeParams={routeParams}
            onUpdateRouteParams={updateRouteParams}
          />
        );
      case 'prompt-guard-lint':
        return (
          <PromptGuardLintTool
            lang={lang}
            routeParams={routeParams}
            onUpdateRouteParams={updateRouteParams}
          />
        );
      case 'gpu-vram-finops':
        return (
          <GpuVramFinopsTool
            lang={lang}
            routeParams={routeParams}
            onUpdateRouteParams={updateRouteParams}
          />
        );
      case 'cbam-carbon-calc':
        return (
          <CbamCarbonCalcTool
            lang={lang}
            routeParams={routeParams}
            onUpdateRouteParams={updateRouteParams}
          />
        );
      case 'cidr-subnet-viz': return <CidrSubnetVizTool lang={lang} />;
      case 'cron-quartz-sim': return <CronQuartzSimTool lang={lang} />;
      case 'semver-changelog-lint': return <SemverChangelogLintTool lang={lang} />;
      case 'base64-hex-codec': return <Base64HexCodecTool lang={lang} />;
      case 'csp-cors-builder': return <CspCorsBuilderTool lang={lang} />;
      case 'docker-compose-lint': return <DockerComposeLintTool lang={lang} />;
      case 'graphql-schema-diff': return <GraphqlSchemaDiffTool lang={lang} />;
      case 'hash-hmac-workbench': return <HashHmacWorkbenchTool lang={lang} />;
      case 'saas-unit-econ': return <SaasUnitEconTool lang={lang} />;
      case 'cloud-finops-tco': return <CloudFinopsTcoTool lang={lang} />;
      case 'sla-uptime-budget': return <SlaUptimeBudgetTool lang={lang} />;
      case 'vn-bhxh-si-2026': return <VnBhxhSi2026Tool lang={lang} />;
      case 'fx-remittance-calc': return <FxRemittanceCalcTool lang={lang} />;
      case 'equity-esop-model': return <EquityEsopModelTool lang={lang} />;
      case 'meeting-tz-overlap': return <MeetingTzOverlapTool lang={lang} />;
      default: return null;
    }
  };

  const renderSidebar = (isMobile: boolean) => (
    <div className="flex flex-col h-full">
      {/* Brand mark */}
      <div className="h-14 px-4 flex items-center justify-between hairline-b shrink-0">
        <button
          type="button"
          onClick={navigateHome}
          className="flex items-center gap-2.5 text-left cursor-pointer group"
        >
          <span className="w-8 h-8 rounded-lg bg-[#111318] dark:bg-[#090b10] border border-amber-600/45 dark:border-amber-500/40 flex items-center justify-center shrink-0 shadow-xs">
            <svg viewBox="0 0 64 64" className="w-5 h-5" fill="none" aria-hidden="true">
              <path d="M12 18h20v6h-7v24h-6V24h-7v-6z" fill="#f59e0b" />
              <path d="M34 18h6l5 17 5-17h6l-8 30h-6l-8-30z" fill="#06b6d4" />
            </svg>
          </span>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold tracking-tight text-[var(--text-primary)] leading-none">
              TVT PRO TOOLS
            </div>
            <div className="font-mono-num text-[10px] text-[var(--text-muted)] mt-0.5">
              30 ENGINES · v5.0
            </div>
          </div>
        </button>

        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label="Close navigation menu"
          >
            <IconClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Navigation List */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5" aria-label="Tool Suite Navigation">
        <div>
          <button
            type="button"
            onClick={navigateHome}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeSlug === null
                ? 'bg-[var(--accent-amber-soft)] text-accent-amber border border-amber-700/30 dark:border-amber-500/30'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
          >
            <IconGrid className="w-4 h-4 shrink-0" />
            <span>{t(lang, 'Tổng Quan Bộ 30 Công Cụ', 'Suite Overview Hub (30)')}</span>
          </button>
        </div>

        {/* Business Group */}
        <div>
          <div className="px-2.5 mb-1.5 flex items-center justify-between">
            <span className="font-mono-num text-[10px] font-semibold uppercase tracking-wider text-accent-amber">
              {t(lang, `Kinh Doanh (${businessTools.length})`, `Business (${businessTools.length})`)}
            </span>
          </div>
          <div className="space-y-0.5">
            {businessTools.map((tool) => {
              const active = activeSlug === tool.slug;
              return (
                <button
                  key={tool.slug}
                  type="button"
                  onClick={() => navigateToTool(tool.slug)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-amber-soft)] text-[var(--text-primary)] border border-amber-700/30 dark:border-amber-500/30 font-semibold'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  <ToolIcon
                    slug={tool.slug}
                    className={`w-4 h-4 shrink-0 ${active ? 'text-accent-amber' : 'text-[var(--text-muted)]'}`}
                  />
                  <span className="text-xs truncate flex-1">
                    {lang === 'vi' ? tool.nameVi : tool.nameEn}
                  </span>
                  <span className="font-mono-num text-[10px] text-[var(--text-muted)]">{tool.index}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Engineering Group */}
        <div>
          <div className="px-2.5 mb-1.5 flex items-center justify-between">
            <span className="font-mono-num text-[10px] font-semibold uppercase tracking-wider text-accent-cyan">
              {t(lang, `Kỹ Thuật (${engineeringTools.length})`, `Engineering (${engineeringTools.length})`)}
            </span>
          </div>
          <div className="space-y-0.5">
            {engineeringTools.map((tool) => {
              const active = activeSlug === tool.slug;
              return (
                <button
                  key={tool.slug}
                  type="button"
                  onClick={() => navigateToTool(tool.slug)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-cyan-soft)] text-[var(--text-primary)] border border-cyan-700/30 dark:border-cyan-500/30 font-semibold'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  <ToolIcon
                    slug={tool.slug}
                    className={`w-4 h-4 shrink-0 ${active ? 'text-accent-cyan' : 'text-[var(--text-muted)]'}`}
                  />
                  <span className="text-xs truncate flex-1">
                    {lang === 'vi' ? tool.nameVi : tool.nameEn}
                  </span>
                  <span className="font-mono-num text-[10px] text-[var(--text-muted)]">{tool.index}</span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Sidebar Footer */}
      <div className="p-3 hairline-t bg-[var(--bg-elevated)]/55 text-[11px] text-[var(--text-muted)] space-y-1.5 shrink-0">
        <div className="flex items-center justify-between font-mono-num">
          <span className="inline-flex items-center gap-1.5 text-accent-emerald font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-600 dark:bg-emerald-500 inline-block" aria-hidden="true" />
            100% LOCAL
          </span>
          <a
            href="https://github.com/tvt987/tvt-tools"
            target="_blank"
            rel="noreferrer"
            className="hover:text-[var(--text-primary)] transition-colors"
          >
            tvt987/tvt-tools
          </a>
        </div>
        <div className="text-[10px] leading-snug">
          {t(lang, 'Mọi tính toán chạy ngay trên trình duyệt — 0 dữ liệu gửi lên máy chủ.', 'Zero server uploads. Built by Truong Van Tinh (TVT Studio).')}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar Rail */}
      <aside className="hidden lg:flex lg:w-[264px] lg:shrink-0 lg:flex-col surface-panel border-y-0 border-l-0 sticky top-0 h-screen no-print">
        {renderSidebar(false)}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-[280px] max-w-[85vw] h-full surface-panel shadow-2xl">
            {renderSidebar(true)}
          </aside>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Utility Bar */}
        <header className="sticky top-0 z-30 h-14 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3 surface-panel border-x-0 border-t-0 backdrop-blur-md no-print">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer shrink-0"
              aria-label="Open navigation menu"
            >
              <IconMenu className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 text-xs">
              <button
                type="button"
                onClick={navigateHome}
                className="font-mono-num font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer shrink-0"
              >
                TVT TOOLS
              </button>
              {activeMeta && (
                <>
                  <span className="text-[var(--text-muted)] shrink-0">/</span>
                  <span className="font-semibold text-[var(--text-primary)] truncate">
                    {activeMeta.index} · {lang === 'vi' ? activeMeta.nameVi : activeMeta.nameEn}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {activeSlug && (
              <button
                type="button"
                onClick={handleCopyShareableLink}
                data-testid="copy-shareable-link"
                aria-label="Copy Shareable Link"
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2 sm:px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  linkCopied
                    ? 'border-emerald-700/35 dark:border-emerald-500/40 bg-[var(--accent-emerald-soft)] text-accent-emerald'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] text-[var(--text-primary)]'
                }`}
              >
                {linkCopied ? (
                  <IconCheck className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <IconLink className="w-3.5 h-3.5 shrink-0 text-accent-cyan" />
                )}
                <span className="hidden md:inline">
                  {linkCopied
                    ? t(lang, 'Đã chép link', 'Link Copied')
                    : t(lang, 'Chép Link', 'Copy Shareable Link')}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] px-2 sm:px-2.5 py-1.5 text-xs text-[var(--text-secondary)] transition-colors cursor-pointer"
              aria-label="Open Command Palette"
            >
              <IconSearch className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t(lang, 'Tìm nhanh...', 'Quick Jump...')}</span>
              <kbd className="hidden sm:inline font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-muted)]">
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              data-testid="shortcuts-trigger"
              className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] px-2 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              aria-label="Keyboard Shortcuts"
              title={t(lang, 'Phím tắt (?)', 'Keyboard Shortcuts (?)')}
            >
              <IconKeyboard className="w-3.5 h-3.5" />
              <kbd className="font-mono-num text-[10px] font-bold">?</kbd>
            </button>

            <button
              type="button"
              onClick={toggleLang}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] px-2 sm:px-2.5 py-1.5 font-mono-num text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer"
              aria-label="Toggle Language"
            >
              {lang === 'vi' ? 'VI' : 'EN'}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              data-testid="theme-toggle"
              className="p-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] text-[var(--text-primary)] transition-colors cursor-pointer"
              aria-label="Toggle Dark Light Theme"
            >
              {theme === 'dark' ? (
                <IconSun className="w-4 h-4 text-amber-400" />
              ) : (
                <IconMoon className="w-4 h-4 text-[#111318]" />
              )}
            </button>
          </div>
        </header>

        {/* Workspace Canvas */}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 py-5 sm:py-6">
          {activeSlug ? (
            <Suspense fallback={<ToolLoadingFallback lang={lang} />}>
              {renderActiveTool()}
            </Suspense>
          ) : (
            <div className="space-y-6">
              {/* Flagship Editorial Overview Hero */}
              <section className="relative rounded-2xl surface-panel grid-backdrop overflow-hidden p-5 sm:p-7">
                <div
                  className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full opacity-10 dark:opacity-20 blur-3xl"
                  style={{ background: 'radial-gradient(circle, var(--accent-amber) 0%, transparent 70%)' }}
                />
                <div
                  className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full opacity-10 dark:opacity-15 blur-3xl"
                  style={{ background: 'radial-gradient(circle, var(--accent-cyan) 0%, transparent 70%)' }}
                />

                <div className="relative flex flex-col lg:flex-row lg:items-end justify-between gap-5">
                  <div className="max-w-2xl">
                    <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md border border-amber-700/30 dark:border-amber-500/35 bg-[var(--accent-amber-soft)] font-mono-num text-[11px] font-semibold text-accent-amber uppercase tracking-wider mb-3">
                      <span>TVT STUDIO · PRO TOOLS v5.0</span>
                    </div>
                    <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)] leading-[1.12]">
                      {t(
                        lang,
                        '30 Công Cụ Kỹ Thuật & Kinh Doanh Chạy 100% Trên Trình Duyệt',
                        '30 Free Pro Client-Side Engineering & Business Engines',
                      )}
                    </h1>
                    <p className="text-sm text-[var(--text-secondary)] mt-2.5 leading-relaxed">
                      {t(
                        lang,
                        'Bộ 30 công cụ zero-server (16 Kỹ thuật + 14 Kinh doanh): CIDR VLSM, Cron/K8s, SemVer Changelog, Hex-Dump/Protobuf/CRC32, OWASP CSP/CORS, Docker Linter, GraphQL Diff, WebCrypto SHA/HMAC/UUIDv7, SaaS Unit Econ, AWS/GCP/Azure/Bare-Metal 3-Yr TCO, SRE SLA Burn-Rate, BHXH 2026 23.5%, Wise/Deel FX, ESOP Exit, Global TZ Overlap, OWASP LLM01, GPU VRAM & EU CBAM 2026.',
                        '30 zero-server engines (16 Engineering + 14 Business): CIDR VLSM, Cron/K8s, SemVer Changelog, Binary Hex-Dump/Protobuf/CRC32, OWASP CSP/CORS Grader, Docker Linter, GraphQL Diff, WebCrypto SHA/HMAC/SRI/UUIDv7, SaaS Unit Econ, 3-Yr Cloud/Bare-Metal TCO, SRE SLA Burn-Rate, VN 2026 Employer BHXH, FX Remittance, ESOP Vesting, Global TZ Overlap, OWASP LLM01, GPU VRAM FinOps & EU CBAM.',
                      )}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5 shrink-0">
                    {[
                      ['30', t(lang, 'Công cụ Pro Free', 'Free Pro Engines'), 'text-accent-amber'],
                      ['0 KB', t(lang, 'Gửi lên Server', 'Uploaded to Cloud'), 'text-accent-emerald'],
                      ['v5.0', t(lang, '16 Kỹ thuật · 14 KD', '16 Eng · 14 Business'), 'text-accent-cyan'],
                      ['Ctrl+K', t(lang, 'Phím tắt (? / Esc)', 'Shortcuts (? / Esc)'), 'text-[var(--text-primary)]'],
                    ].map(([val, lbl, cls]) => (
                      <div
                        key={lbl}
                        className="rounded-lg bg-[var(--bg-surface)]/95 border border-[var(--border-hairline)] px-3 py-2 min-w-[118px]"
                      >
                        <div className={`font-mono-num text-base font-bold ${cls}`}>{val}</div>
                        <div className="text-[11px] text-[var(--text-muted)] truncate">{lbl}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* 60fps Interactive SQL ERD & OWASP Attack Probe Workbench (v3.0) */}
              <Suspense
                fallback={
                  <div className="surface-panel flex h-[380px] items-center justify-center rounded-2xl font-mono-num text-xs text-[var(--text-muted)]">
                    {t(lang, 'Đang khởi tạo bàn thử nghiệm 60fps SQL ERD & OWASP...', 'Initializing 60fps SQL ERD & OWASP Radar...')}
                  </div>
                }
              >
                <LiveArchWorkbenchHero
                  lang={lang}
                  theme={theme}
                  onLaunchTool={navigateToTool}
                />
              </Suspense>

              {/* Filter & Search Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <SegmentedTabs<'all' | ToolCategory>
                  value={hubCategory}
                  onChange={setHubCategory}
                  options={[
                    { value: 'all', label: t(lang, `Tất cả (${TOOLS_META.length})`, `All (${TOOLS_META.length})`) },
                    { value: 'business', label: t(lang, `Kinh doanh & Tài chính (${businessTools.length})`, `Business & Finance (${businessTools.length})`) },
                    { value: 'engineering', label: t(lang, `Kỹ thuật & Lập trình (${engineeringTools.length})`, `Engineering & Dev (${engineeringTools.length})`) },
                  ]}
                />

                <div className="relative w-full sm:w-72">
                  <IconSearch className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={hubSearch}
                    onChange={(e) => setHubSearch(e.target.value)}
                    placeholder={t(lang, 'Lọc 30 công cụ (cidr, cron, csp, bhxh, esop)...', 'Filter 30 engines (cidr, cron, csp, bhxh, esop)...')}
                    className="input-pro w-full rounded-lg pl-9 pr-3 py-2 text-xs"
                  />
                </div>
              </div>

              {/* 30-Engine Bento Card Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" data-testid="hub-tool-grid">
                {filteredHubTools.map((tool) => {
                  const isAmber = tool.accent === 'amber';
                  return (
                    <button
                      key={tool.slug}
                      type="button"
                      data-tool-card={tool.slug}
                      onClick={() => navigateToTool(tool.slug)}
                      className={`group text-left surface-panel rounded-xl p-4 sm:p-5 transition-all duration-150 cursor-pointer flex flex-col justify-between gap-4 hover:-translate-y-0.5 ${
                        isAmber
                          ? 'hover:border-amber-700/45 dark:hover:border-amber-500/45'
                          : 'hover:border-cyan-700/45 dark:hover:border-cyan-500/45'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`w-9 h-9 rounded-lg flex items-center justify-center border ${
                                isAmber
                                  ? 'bg-[var(--accent-amber-soft)] border-amber-700/25 dark:border-amber-500/30 text-accent-amber'
                                  : 'bg-[var(--accent-cyan-soft)] border-cyan-700/25 dark:border-cyan-500/30 text-accent-cyan'
                              }`}
                            >
                              <ToolIcon slug={tool.slug} className="w-4 h-4" />
                            </span>
                            <span className="font-mono-num text-[11px] font-semibold text-[var(--text-muted)]">
                              ENGINE {tool.index}
                            </span>
                          </div>
                          <IconArrowRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] group-hover:translate-x-0.5 transition-all" />
                        </div>

                        <h2 className="font-display text-base font-bold text-[var(--text-primary)] leading-snug">
                          {lang === 'vi' ? tool.nameVi : tool.nameEn}
                        </h2>
                        <p className="text-xs text-[var(--text-secondary)] mt-1.5 leading-relaxed line-clamp-2">
                          {lang === 'vi' ? tool.descVi : tool.descEn}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-2 hairline-t">
                        {tool.badges.map((badge) => (
                          <span
                            key={badge}
                            className="font-mono-num text-[10px] px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
                          >
                            {badge}
                          </span>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      </div>

      {paletteOpen && (
        <Suspense fallback={null}>
          <CommandPalette
            open={paletteOpen}
            onClose={() => setPaletteOpen(false)}
            lang={lang}
            theme={theme}
            onSelectTool={(slug) => navigateToTool(slug)}
            onGoHome={navigateHome}
            onToggleLang={toggleLang}
            onToggleTheme={toggleTheme}
          />
        </Suspense>
      )}

      {shortcutsOpen && (
        <Suspense fallback={null}>
          <ShortcutsModal
            open={shortcutsOpen}
            onClose={() => setShortcutsOpen(false)}
            lang={lang}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
