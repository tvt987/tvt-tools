import { Suspense, lazy, startTransition, useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  TOOLS_META,
  getToolBySlug,
  t,
  type Lang,
  type Theme,
  type ToolCategory,
  type ToolMeta,
  type ToolSlug,
} from './i18n/toolsMeta';
import {
  buildShareableHash,
  buildShareableUrl,
  parseHashRoute,
  type ParsedHashRoute,
} from './engines/urlPresetState';
import {
  loadPinnedFavorites,
  loadRecentTools,
  recordRecentTool,
  savePinnedFavorites,
  saveRecentTools,
  shouldTriggerSingleKeyShortcut,
  togglePinnedFavorite,
} from './engines/v6/workspacePrefs';
import {
  IconArrowRight,
  IconCheck,
  IconClock,
  IconClose,
  IconGrid,
  IconKeyboard,
  IconLink,
  IconMenu,
  IconMoon,
  IconSearch,
  IconStar,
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
const VietQrProTool = lazy(() => import('./tools/VietQrProTool').then((m) => ({ default: m.VietQrProTool })));
const GrossNetVnTool = lazy(() => import('./tools/GrossNetVnTool').then((m) => ({ default: m.GrossNetVnTool })));
const InvoiceA4Tool = lazy(() => import('./tools/InvoiceA4Tool').then((m) => ({ default: m.InvoiceA4Tool })));
const ImageStudioTool = lazy(() => import('./tools/ImageStudioTool').then((m) => ({ default: m.ImageStudioTool })));
const FinanceLabTool = lazy(() => import('./tools/FinanceLabTool').then((m) => ({ default: m.FinanceLabTool })));
const FreelanceB2bTool = lazy(() => import('./tools/FreelanceB2bTool').then((m) => ({ default: m.FreelanceB2bTool })));
const SchemaForgeTool = lazy(() => import('./tools/SchemaForgeTool').then((m) => ({ default: m.SchemaForgeTool })));
const CryptoLabTool = lazy(() => import('./tools/CryptoLabTool').then((m) => ({ default: m.CryptoLabTool })));
const RegexLabTool = lazy(() => import('./tools/RegexLabTool').then((m) => ({ default: m.RegexLabTool })));
const SqlStudioTool = lazy(() => import('./tools/SqlStudioTool').then((m) => ({ default: m.SqlStudioTool })));
const DesignTokensTool = lazy(() => import('./tools/DesignTokensTool').then((m) => ({ default: m.DesignTokensTool })));
const ApiDiffLabTool = lazy(() => import('./tools/ApiDiffLabTool').then((m) => ({ default: m.ApiDiffLabTool })));
const PromptGuardLintTool = lazy(() => import('./tools/PromptGuardLintTool').then((m) => ({ default: m.PromptGuardLintTool })));
const GpuVramFinopsTool = lazy(() => import('./tools/GpuVramFinopsTool').then((m) => ({ default: m.GpuVramFinopsTool })));
const CbamCarbonCalcTool = lazy(() => import('./tools/CbamCarbonCalcTool').then((m) => ({ default: m.CbamCarbonCalcTool })));
const CidrSubnetVizTool = lazy(() => import('./tools/CidrSubnetVizTool').then((m) => ({ default: m.CidrSubnetVizTool })));
const CronQuartzSimTool = lazy(() => import('./tools/CronQuartzSimTool').then((m) => ({ default: m.CronQuartzSimTool })));
const SemverChangelogLintTool = lazy(() => import('./tools/SemverChangelogLintTool').then((m) => ({ default: m.SemverChangelogLintTool })));
const Base64HexCodecTool = lazy(() => import('./tools/Base64HexCodecTool').then((m) => ({ default: m.Base64HexCodecTool })));
const CspCorsBuilderTool = lazy(() => import('./tools/CspCorsBuilderTool').then((m) => ({ default: m.CspCorsBuilderTool })));
const DockerComposeLintTool = lazy(() => import('./tools/DockerComposeLintTool').then((m) => ({ default: m.DockerComposeLintTool })));
const GraphqlSchemaDiffTool = lazy(() => import('./tools/GraphqlSchemaDiffTool').then((m) => ({ default: m.GraphqlSchemaDiffTool })));
const HashHmacWorkbenchTool = lazy(() => import('./tools/HashHmacWorkbenchTool').then((m) => ({ default: m.HashHmacWorkbenchTool })));
const SaasUnitEconTool = lazy(() => import('./tools/SaasUnitEconTool').then((m) => ({ default: m.SaasUnitEconTool })));
const CloudFinopsTcoTool = lazy(() => import('./tools/CloudFinopsTcoTool').then((m) => ({ default: m.CloudFinopsTcoTool })));
const SlaUptimeBudgetTool = lazy(() => import('./tools/SlaUptimeBudgetTool').then((m) => ({ default: m.SlaUptimeBudgetTool })));
const VnBhxhSi2026Tool = lazy(() => import('./tools/VnBhxhSi2026Tool').then((m) => ({ default: m.VnBhxhSi2026Tool })));
const FxRemittanceCalcTool = lazy(() => import('./tools/FxRemittanceCalcTool').then((m) => ({ default: m.FxRemittanceCalcTool })));
const EquityEsopModelTool = lazy(() => import('./tools/EquityEsopModelTool').then((m) => ({ default: m.EquityEsopModelTool })));
const MeetingTzOverlapTool = lazy(() => import('./tools/MeetingTzOverlapTool').then((m) => ({ default: m.MeetingTzOverlapTool })));
const OpenApiMockStudioTool = lazy(() => import('./tools/OpenApiMockStudioTool').then((m) => ({ default: m.OpenApiMockStudioTool })));
const K8sHpaCostSimTool = lazy(() => import('./tools/K8sHpaCostSimTool').then((m) => ({ default: m.K8sHpaCostSimTool })));
const MermaidArchStudioTool = lazy(() => import('./tools/MermaidArchStudioTool').then((m) => ({ default: m.MermaidArchStudioTool })));
const JwtOauthPkceLabTool = lazy(() => import('./tools/JwtOauthPkceLabTool').then((m) => ({ default: m.JwtOauthPkceLabTool })));
const B2bContractRoiTool = lazy(() => import('./tools/B2bContractRoiTool').then((m) => ({ default: m.B2bContractRoiTool })));
const AiAgentTokenRoiTool = lazy(() => import('./tools/AiAgentTokenRoiTool').then((m) => ({ default: m.AiAgentTokenRoiTool })));
const StructuralArchAuditorTool = lazy(() => import('./tools/StructuralArchAuditorTool').then((m) => ({ default: m.StructuralArchAuditorTool })));
const ChaosSloLabTool = lazy(() => import('./tools/ChaosSloLabTool').then((m) => ({ default: m.ChaosSloLabTool })));

const CLS_UTIL_BTN =
  'rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] transition-colors cursor-pointer';
const CLS_NAV_IDLE =
  'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] border border-transparent';
const CLS_NAV_AMBER =
  'bg-[var(--accent-amber-soft)] text-[var(--text-primary)] border border-amber-700/30 dark:border-amber-500/30 font-semibold';
const CLS_NAV_CYAN =
  'bg-[var(--accent-cyan-soft)] text-[var(--text-primary)] border border-cyan-700/30 dark:border-cyan-500/30 font-semibold';

function readPref<T extends string>(key: string, a: T, b: T, fallback: T): T {
  try {
    const v = window.localStorage.getItem(key);
    return v === a ? a : v === b ? b : fallback;
  } catch {
    return fallback;
  }
}

function ToolLoadingFallback({ lang }: { lang: Lang }) {
  return (
    <div
      className="surface-panel panel-enter rounded-xl p-6 space-y-4"
      role="status"
      aria-live="polite"
      data-testid="tool-loading-skeleton"
    >
      <div className="h-5 w-40 rounded skeleton-shimmer" />
      <div className="h-8 w-80 max-w-full rounded skeleton-shimmer" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-20 rounded-lg skeleton-shimmer" />
        ))}
      </div>
      <div className="h-40 w-full rounded-lg skeleton-shimmer" />
      <div className="text-xs font-mono-num text-[var(--text-muted)]">
        {t(lang, 'Đang nạp module công cụ...', 'Loading precision engine chunk...')}
      </div>
    </div>
  );
}

export function App() {
  const [route, setRoute] = useState<ParsedHashRoute>(() => {
    const initial = parseHashRoute();
    if (initial.slug === null && typeof window !== 'undefined' && window.location.search) {
      try {
        const replay = new URLSearchParams(window.location.search).get('replay')?.trim();
        if (replay) {
          return {
            slug: 'chaos-slo-lab',
            params: { replay },
            isLegacyAlias: false,
            canonicalHash: buildShareableHash('chaos-slo-lab', { replay }),
          };
        }
      } catch {
        // ignore malformed query string
      }
    }
    return initial;
  });
  const [theme, setTheme] = useState<Theme>(() => readPref('tvt-tools-theme', 'light', 'dark', 'dark'));
  const [lang, setLang] = useState<Lang>(() => readPref('tvt-tools-lang', 'vi', 'en', 'vi'));
  const [pinnedSlugs, setPinnedSlugs] = useState<ToolSlug[]>(() => loadPinnedFavorites());
  const [recentSlugs, setRecentSlugs] = useState<ToolSlug[]>(() => loadRecentTools());
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [hubCategory, setHubCategory] = useState<'all' | 'pinned' | ToolCategory>('all');
  const [hubSearch, setHubSearch] = useState('');
  const [linkCopied, setLinkCopied] = useState(false);

  const activeSlug = route.slug;
  const routeParams = route.params;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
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

  useEffect(() => savePinnedFavorites(pinnedSlugs), [pinnedSlugs]);
  useEffect(() => saveRecentTools(recentSlugs), [recentSlugs]);

  useEffect(() => {
    if (activeSlug) setRecentSlugs((prev) => recordRecentTool(prev, activeSlug));
  }, [activeSlug]);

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
            // ignore
          }
        }
        return parseHashRoute(nextHash);
      });
    },
    [],
  );

  const toggleTheme = useCallback(() => setTheme((p) => (p === 'dark' ? 'light' : 'dark')), []);
  const toggleLang = useCallback(() => setLang((p) => (p === 'vi' ? 'en' : 'vi')), []);
  const handleTogglePin = useCallback((slug: ToolSlug) => {
    setPinnedSlugs((prev) => togglePinnedFavorite(prev, slug));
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
      el.style.cssText = 'position:fixed;opacity:0';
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
      const targetLike = e.target instanceof HTMLElement ? e.target : null;
      if (!shouldTriggerSingleKeyShortcut(targetLike, e)) return;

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

  const activeMeta = useMemo(() => (activeSlug ? getToolBySlug(activeSlug) ?? null : null), [activeSlug]);
  const businessTools = useMemo(() => TOOLS_META.filter((item) => item.category === 'business'), []);
  const engineeringTools = useMemo(() => TOOLS_META.filter((item) => item.category === 'engineering'), []);
  const pinnedSet = useMemo(() => new Set<ToolSlug>(pinnedSlugs), [pinnedSlugs]);
  const pinnedTools = useMemo(
    () => pinnedSlugs.map((s) => getToolBySlug(s)).filter((x): x is ToolMeta => Boolean(x)),
    [pinnedSlugs],
  );
  const recentTools = useMemo(
    () => recentSlugs.map((s) => getToolBySlug(s)).filter((x): x is ToolMeta => Boolean(x)),
    [recentSlugs],
  );

  const deferredHubSearch = useDeferredValue(hubSearch);
  const deferredHubCategory = useDeferredValue(hubCategory);

  const filteredHubTools = useMemo(() => {
    const q = deferredHubSearch.trim().toLowerCase();
    return TOOLS_META.filter((tool) => {
      if (deferredHubCategory === 'pinned' && !pinnedSet.has(tool.slug)) return false;
      if (deferredHubCategory !== 'all' && deferredHubCategory !== 'pinned' && tool.category !== deferredHubCategory) return false;
      if (!q) return true;
      return `${tool.slug} ${tool.nameVi} ${tool.nameEn} ${tool.descVi} ${tool.descEn} ${tool.keywords.join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [deferredHubCategory, deferredHubSearch, pinnedSet]);

  const renderActiveTool = () => {
    const rp = { lang, routeParams, onUpdateRouteParams: updateRouteParams };
    switch (activeSlug) {
      case 'vietqr-pro': return <VietQrProTool lang={lang} />;
      case 'gross-net-vn': return <GrossNetVnTool lang={lang} />;
      case 'invoice-a4': return <InvoiceA4Tool lang={lang} />;
      case 'image-studio': return <ImageStudioTool lang={lang} />;
      case 'finance-lab': return <FinanceLabTool lang={lang} />;
      case 'freelance-b2b-calc': return <FreelanceB2bTool {...rp} />;
      case 'schema-forge': return <SchemaForgeTool lang={lang} />;
      case 'crypto-lab': return <CryptoLabTool lang={lang} />;
      case 'regex-lab': return <RegexLabTool lang={lang} />;
      case 'sql-studio': return <SqlStudioTool lang={lang} />;
      case 'design-tokens': return <DesignTokensTool lang={lang} />;
      case 'api-diff-lab': return <ApiDiffLabTool {...rp} />;
      case 'prompt-guard-lint': return <PromptGuardLintTool {...rp} />;
      case 'gpu-vram-finops': return <GpuVramFinopsTool {...rp} />;
      case 'cbam-carbon-calc': return <CbamCarbonCalcTool {...rp} />;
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
      case 'openapi-mock-studio': return <OpenApiMockStudioTool lang={lang} />;
      case 'k8s-hpa-cost-sim': return <K8sHpaCostSimTool lang={lang} />;
      case 'mermaid-arch-studio': return <MermaidArchStudioTool lang={lang} />;
      case 'jwt-oauth-pkce-lab': return <JwtOauthPkceLabTool lang={lang} />;
      case 'b2b-contract-roi': return <B2bContractRoiTool lang={lang} />;
      case 'ai-agent-token-roi': return <AiAgentTokenRoiTool lang={lang} />;
      case 'arch-auditor': return <StructuralArchAuditorTool {...rp} />;
      case 'chaos-slo-lab': return <ChaosSloLabTool {...rp} />;
      default: return null;
    }
  };

  const renderSidebarRow = (tool: ToolMeta, mode: 'pin' | 'recent' | 'cat') => {
    const active = activeSlug === tool.slug;
    const accentCls = tool.accent === 'amber' ? CLS_NAV_AMBER : CLS_NAV_CYAN;
    const iconColor = active || mode === 'pin'
      ? tool.accent === 'amber' ? 'text-accent-amber' : 'text-accent-cyan'
      : 'text-[var(--text-muted)]';
    const rowBtn = (
      <button
        type="button"
        onClick={() => navigateToTool(tool.slug)}
        className={`flex-1 min-w-0 w-full flex items-center gap-2 px-2.5 ${mode === 'cat' ? 'py-2' : 'py-1.5'} rounded-lg text-left transition-colors cursor-pointer ${
          active ? accentCls : CLS_NAV_IDLE
        }`}
      >
        <ToolIcon slug={tool.slug} className={`${mode === 'cat' ? 'w-3.5 h-3.5' : 'w-3.5 h-3.5'} shrink-0 ${iconColor}`} />
        <span className="text-[11.5px] whitespace-nowrap flex-1">{lang === 'vi' ? tool.navVi : tool.navEn}</span>
        {mode !== 'pin' && <span className="font-mono-num text-[10px] text-[var(--text-muted)] shrink-0">{tool.index}</span>}
      </button>
    );
    if (mode !== 'pin') return <div key={`${mode}-${tool.slug}`}>{rowBtn}</div>;
    return (
      <div key={`pin-${tool.slug}`} className="flex items-center gap-1">
        {rowBtn}
        <button
          type="button"
          onClick={() => handleTogglePin(tool.slug)}
          aria-label={`Unpin ${tool.nameEn}`}
          className="p-1.5 rounded-md text-accent-amber hover:bg-[var(--bg-elevated)] cursor-pointer shrink-0"
        >
          <IconStar filled className="w-3 h-3" />
        </button>
      </div>
    );
  };

  const renderQuickRow = (items: readonly ToolMeta[], kind: 'pin' | 'recent') =>
    items.length > 0 && (
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center gap-1.5 font-mono-num text-[10px] font-bold uppercase tracking-wider shrink-0 ${
            kind === 'pin' ? 'text-accent-amber' : 'text-[var(--text-muted)]'
          }`}
        >
          {kind === 'pin' ? <IconStar filled className="w-3.5 h-3.5" /> : <IconClock className="w-3.5 h-3.5" />}
          {kind === 'pin' ? t(lang, 'Đã ghim', 'Pinned') : t(lang, 'Mở gần đây', 'Recent')}
        </span>
        {items.map((tool) => (
          <button
            key={`hub-${kind}-${tool.slug}`}
            type="button"
            onClick={() => navigateToTool(tool.slug)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
              kind === 'pin'
                ? 'border-amber-700/30 dark:border-amber-500/35 bg-[var(--accent-amber-soft)] text-[var(--text-primary)] hover:border-amber-500'
                : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
            }`}
          >
            <ToolIcon slug={tool.slug} className={`w-3.5 h-3.5 shrink-0 ${kind === 'pin' ? 'text-accent-amber' : ''}`} />
            <span>{lang === 'vi' ? tool.nameVi : tool.nameEn}</span>
          </button>
        ))}
      </div>
    );

  const renderSidebar = (isMobile: boolean) => (
    <div className="flex flex-col h-full">
      <div className="h-14 px-4 flex items-center justify-between hairline-b shrink-0">
        <button type="button" onClick={navigateHome} className="flex items-center gap-2.5 text-left cursor-pointer group">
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
            <div className="font-mono-num text-[10px] text-[var(--text-muted)] mt-0.5">38 ENGINES · v9.0</div>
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

      <nav className="flex-1 overflow-y-auto scroll-contain px-2.5 py-3 space-y-5" aria-label="Tool Suite Navigation">
        <div>
          <button
            type="button"
            onClick={navigateHome}
            className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeSlug === null
                ? 'bg-[var(--accent-amber-soft)] text-accent-amber border border-amber-700/30 dark:border-amber-500/30'
                : CLS_NAV_IDLE
            }`}
          >
            <IconGrid className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">{t(lang, 'Tổng Quan 38 Công Cụ', 'Suite Overview (38)')}</span>
          </button>
        </div>

        {pinnedTools.length > 0 && (
          <div data-testid="sidebar-pinned-section">
            <div className="px-2.5 mb-1.5 inline-flex items-center gap-1.5 font-mono-num text-[10px] font-semibold uppercase tracking-wider text-accent-amber">
              <IconStar filled className="w-3 h-3" />
              {t(lang, `Đã Ghim (${pinnedTools.length})`, `Pinned (${pinnedTools.length})`)}
            </div>
            <div className="space-y-0.5">{pinnedTools.map((item) => renderSidebarRow(item, 'pin'))}</div>
          </div>
        )}

        {recentTools.length > 0 && (
          <div data-testid="sidebar-recent-section">
            <div className="px-2.5 mb-1.5 inline-flex items-center gap-1.5 font-mono-num text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <IconClock className="w-3 h-3" />
              {t(lang, `Mở Gần Đây (${recentTools.length})`, `Recent (${recentTools.length})`)}
            </div>
            <div className="space-y-0.5">{recentTools.map((item) => renderSidebarRow(item, 'recent'))}</div>
          </div>
        )}

        <div>
          <div className="px-2.5 mb-1.5 font-mono-num text-[10px] font-semibold uppercase tracking-wider text-accent-amber">
            {t(lang, `Kinh Doanh (${businessTools.length})`, `Business (${businessTools.length})`)}
          </div>
          <div className="space-y-0.5">{businessTools.map((item) => renderSidebarRow(item, 'cat'))}</div>
        </div>

        <div>
          <div className="px-2.5 mb-1.5 font-mono-num text-[10px] font-semibold uppercase tracking-wider text-accent-cyan">
            {t(lang, `Kỹ Thuật (${engineeringTools.length})`, `Engineering (${engineeringTools.length})`)}
          </div>
          <div className="space-y-0.5">{engineeringTools.map((item) => renderSidebarRow(item, 'cat'))}</div>
        </div>
      </nav>

      <div className="p-3 hairline-t bg-[var(--bg-elevated)]/55 text-[11px] text-[var(--text-muted)] space-y-1.5 shrink-0">
        <div className="flex items-center justify-between font-mono-num">
          <span className="inline-flex items-center gap-1.5 text-accent-emerald font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-600 dark:bg-emerald-500 inline-block" aria-hidden="true" />
            100% LOCAL
          </span>
          <a href="https://github.com/tvt987/tvt-tools" target="_blank" rel="noreferrer" className="hover:text-[var(--text-primary)] transition-colors">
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
      <aside className="hidden lg:flex lg:w-[232px] lg:shrink-0 lg:flex-col surface-panel border-y-0 border-l-0 sticky top-0 h-screen no-print">
        {renderSidebar(false)}
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-[#090b10]/80" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative z-10 w-[280px] max-w-[85vw] h-full surface-panel shadow-2xl">
            {renderSidebar(true)}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-12 px-3 sm:px-4 flex items-center justify-between gap-2 sm:gap-3 surface-panel border-x-0 border-t-0 no-print">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className={`lg:hidden p-1.5 text-[var(--text-primary)] shrink-0 ${CLS_UTIL_BTN}`}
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
              <>
                <button
                  type="button"
                  onClick={() => handleTogglePin(activeSlug)}
                  data-testid="pin-active-tool"
                  aria-label={pinnedSet.has(activeSlug) ? 'Unpin favorite tool' : 'Pin favorite tool'}
                  aria-pressed={pinnedSet.has(activeSlug)}
                  className={`inline-flex items-center gap-1.5 px-2 py-1.5 text-xs font-medium ${
                    pinnedSet.has(activeSlug)
                      ? 'rounded-lg border border-amber-700/35 dark:border-amber-500/40 bg-[var(--accent-amber-soft)] text-accent-amber cursor-pointer'
                      : `${CLS_UTIL_BTN} text-[var(--text-secondary)] hover:text-[var(--text-primary)]`
                  }`}
                >
                  <IconStar filled={pinnedSet.has(activeSlug)} className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden lg:inline">
                    {pinnedSet.has(activeSlug) ? t(lang, 'Đã ghim', 'Pinned') : t(lang, 'Ghim', 'Pin')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyShareableLink}
                  data-testid="copy-shareable-link"
                  aria-label="Copy Shareable Link"
                  className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-medium ${
                    linkCopied
                      ? 'rounded-lg border border-emerald-700/35 dark:border-emerald-500/40 bg-[var(--accent-emerald-soft)] text-accent-emerald cursor-pointer'
                      : `${CLS_UTIL_BTN} text-[var(--text-primary)]`
                  }`}
                >
                  {linkCopied ? <IconCheck className="w-3.5 h-3.5 shrink-0" /> : <IconLink className="w-3.5 h-3.5 shrink-0 text-accent-cyan" />}
                  <span className="hidden md:inline">
                    {linkCopied ? t(lang, 'Đã chép link', 'Link Copied') : t(lang, 'Chép Link', 'Copy Shareable Link')}
                  </span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className={`inline-flex items-center gap-2 px-2 sm:px-2.5 py-1.5 text-xs text-[var(--text-secondary)] ${CLS_UTIL_BTN}`}
              aria-label="Open Command Palette"
            >
              <IconSearch className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t(lang, 'Tìm nhanh', 'Quick Jump')}</span>
              <kbd className="hidden sm:inline font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-muted)]">
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              data-testid="shortcuts-trigger"
              className={`hidden sm:inline-flex items-center gap-1 px-2 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] ${CLS_UTIL_BTN}`}
              aria-label="Keyboard Shortcuts"
              title={t(lang, 'Phím tắt (?)', 'Keyboard Shortcuts (?)')}
            >
              <IconKeyboard className="w-3.5 h-3.5" />
              <kbd className="font-mono-num text-[10px] font-bold">?</kbd>
            </button>

            <button
              type="button"
              onClick={toggleLang}
              className={`px-2 sm:px-2.5 py-1.5 font-mono-num text-xs font-semibold text-[var(--text-primary)] ${CLS_UTIL_BTN}`}
              aria-label="Toggle Language"
            >
              {lang === 'vi' ? 'VI' : 'EN'}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              data-testid="theme-toggle"
              className={`p-2 text-[var(--text-primary)] ${CLS_UTIL_BTN}`}
              aria-label="Toggle Dark Light Theme"
            >
              {theme === 'dark' ? <IconSun className="w-4 h-4 text-amber-400" /> : <IconMoon className="w-4 h-4 text-[#111318]" />}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1400px] mx-auto px-3.5 sm:px-4 py-3">
          {activeSlug ? (
            <div key={activeSlug} className="panel-enter">
              <Suspense fallback={<ToolLoadingFallback lang={lang} />}>{renderActiveTool()}</Suspense>
            </div>
          ) : (
            <div className="space-y-3 panel-enter">
              {/* Sleek Single-Row 56px Executive Telemetry Strip — Uncrops LiveArchWorkbenchHero Above Fold */}
              <section
                data-testid="executive-telemetry-strip"
                className="relative rounded-xl surface-panel grid-backdrop overflow-hidden px-3.5 py-2.5 lg:h-[56px] lg:py-0 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5"
              >
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md border border-amber-700/30 dark:border-amber-500/35 bg-[var(--accent-amber-soft)] font-mono-num text-[10.5px] font-extrabold text-accent-amber uppercase tracking-wider shrink-0">
                    TVT PRO TOOLS v9.0
                  </span>
                  <h1 className="font-display text-sm sm:text-base font-bold tracking-tight text-[var(--text-primary)]">
                    {t(
                      lang,
                      '38 Công Cụ Kỹ Thuật & Kinh Doanh Zero-Server',
                      '38 Local Client-Side Engineering & Business Engines',
                    )}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0 lg:shrink-0 font-mono-num text-[11px]">
                  <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-2 py-1 font-semibold text-accent-amber">
                    38 Local Engines
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-600/30 bg-[var(--accent-emerald-soft)] px-2 py-1 font-semibold text-accent-emerald">
                    0 KB Cloud
                  </span>
                  <span className="hidden 2xl:inline-flex items-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-2 py-1 text-[var(--text-secondary)]">
                    22 Eng · 16 Biz
                  </span>
                  <button
                    type="button"
                    onClick={() => navigateToTool('chaos-slo-lab')}
                    data-testid="launch-tool-38-pill"
                    className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-[var(--accent-cyan-soft)] px-2 py-1 font-bold text-accent-cyan hover:border-cyan-400 transition-colors cursor-pointer"
                  >
                    #38 Chaos SLO
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateToTool('arch-auditor')}
                    data-testid="launch-tool-37-pill"
                    className="hidden xl:inline-flex items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 px-2 py-1 font-bold text-[var(--text-primary)] hover:border-cyan-400 transition-colors cursor-pointer"
                  >
                    #37 Auditor
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaletteOpen(true)}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-1 font-bold text-[var(--text-primary)] hover:border-cyan-500 transition-colors cursor-pointer"
                  >
                    Ctrl+K
                  </button>
                </div>
              </section>

              <Suspense
                fallback={
                  <div className="surface-panel rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="h-5 w-64 max-w-full rounded skeleton-shimmer" />
                      <div className="h-7 w-48 rounded-lg skeleton-shimmer" />
                    </div>
                    <div className="h-[520px] w-full rounded-xl skeleton-shimmer" />
                  </div>
                }
              >
                <LiveArchWorkbenchHero lang={lang} theme={theme} onLaunchTool={navigateToTool} />
              </Suspense>

              {(pinnedTools.length > 0 || recentTools.length > 0) && (
                <section data-testid="hub-quick-access" className="surface-panel rounded-xl px-4 py-3 space-y-2.5">
                  {renderQuickRow(pinnedTools, 'pin')}
                  {renderQuickRow(recentTools, 'recent')}
                </section>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <SegmentedTabs<'all' | 'pinned' | ToolCategory>
                  value={hubCategory}
                  onChange={(cat) => startTransition(() => setHubCategory(cat))}
                  options={[
                    { value: 'all', label: t(lang, `Tất cả (${TOOLS_META.length})`, `All (${TOOLS_META.length})`) },
                    { value: 'business', label: t(lang, `Kinh doanh (${businessTools.length})`, `Business (${businessTools.length})`) },
                    { value: 'engineering', label: t(lang, `Kỹ thuật (${engineeringTools.length})`, `Engineering (${engineeringTools.length})`) },
                    { value: 'pinned', label: t(lang, `Đã ghim (${pinnedTools.length})`, `Pinned (${pinnedTools.length})`) },
                  ]}
                />

                <div className="relative w-full sm:w-80">
                  <IconSearch className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={hubSearch}
                    onChange={(e) => setHubSearch(e.target.value)}
                    placeholder={t(lang, 'Lọc 38 công cụ (sql, openapi, k8s...)', 'Filter 38 tools (sql, openapi, k8s...)')}
                    className="input-pro w-full rounded-lg pl-9 pr-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" data-testid="hub-tool-grid">
                {filteredHubTools.map((tool) => {
                  const isAmber = tool.accent === 'amber';
                  const isPinned = pinnedSet.has(tool.slug);
                  return (
                    <article
                      key={tool.slug}
                      data-tool-card={tool.slug}
                      className={`group relative surface-panel tool-card-cv rounded-xl flex flex-col ${
                        isAmber
                          ? 'hover:border-amber-700/45 dark:hover:border-amber-500/45'
                          : 'hover:border-cyan-700/45 dark:hover:border-cyan-500/45'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleTogglePin(tool.slug)}
                        data-testid={`pin-tool-${tool.slug}`}
                        aria-label={isPinned ? `Unpin ${tool.nameEn}` : `Pin ${tool.nameEn}`}
                        aria-pressed={isPinned}
                        className={`absolute top-4 right-11 sm:top-5 sm:right-12 z-10 p-1.5 rounded-lg border transition-colors cursor-pointer ${
                          isPinned
                            ? 'border-amber-600/35 bg-[var(--accent-amber-soft)] text-accent-amber'
                            : 'border-transparent text-[var(--text-muted)] hover:text-accent-amber hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        <IconStar filled={isPinned} className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => navigateToTool(tool.slug)}
                        className="w-full h-full text-left p-4 sm:p-5 cursor-pointer flex flex-col justify-between gap-4"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-3">
                            <div className="flex items-center gap-2.5 pr-9 min-w-0">
                              <span
                                className={`w-9 h-9 rounded-lg flex items-center justify-center border shrink-0 ${
                                  isAmber
                                    ? 'bg-[var(--accent-amber-soft)] border-amber-700/25 dark:border-amber-500/30 text-accent-amber'
                                    : 'bg-[var(--accent-cyan-soft)] border-cyan-700/25 dark:border-cyan-500/30 text-accent-cyan'
                                }`}
                              >
                                <ToolIcon slug={tool.slug} className="w-4 h-4" />
                              </span>
                              <span className="font-mono-num text-[11px] font-semibold text-[var(--text-muted)] truncate">
                                ENGINE {tool.index}
                              </span>
                            </div>
                            <IconArrowRight className="w-4 h-4 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] group-hover:translate-x-0.5 transition-transform" />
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
                    </article>
                  );
                })}
              </div>

              {filteredHubTools.length === 0 && (
                <div className="surface-panel rounded-xl py-10 px-4 text-center text-sm text-[var(--text-muted)]">
                  {hubCategory === 'pinned'
                    ? t(lang, 'Chưa có công cụ nào được ghim. Nhấn ngôi sao trên thẻ công cụ để ghim nhanh.', 'No pinned favorites yet. Click the star icon on any tool card to pin it here.')
                    : t(lang, 'Không tìm thấy công cụ phù hợp.', 'No matching tools found.')}
                </div>
              )}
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
            pinnedSlugs={pinnedSlugs}
            recentSlugs={recentSlugs}
            onTogglePin={handleTogglePin}
            onSelectTool={(slug) => navigateToTool(slug)}
            onGoHome={navigateHome}
            onToggleLang={toggleLang}
            onToggleTheme={toggleTheme}
          />
        </Suspense>
      )}

      {shortcutsOpen && (
        <Suspense fallback={null}>
          <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} lang={lang} />
        </Suspense>
      )}
    </div>
  );
}

export default App;
