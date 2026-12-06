import type { SVGProps } from 'react';
import type { ToolSlug } from '../i18n/toolsMeta';

type IconProps = SVGProps<SVGSVGElement>;

function Svg({ children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {children}
    </svg>
  );
}

const mkPath = (d: string) => (p: IconProps) => (
  <Svg {...p}>
    <path d={d} />
  </Svg>
);

export const IconGrid = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <rect x="14" y="14" width="7" height="7" rx="1.5" />
  </Svg>
);

export const IconQr = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="3" width="7" height="7" rx="1" />
    <rect x="14" y="3" width="7" height="7" rx="1" />
    <rect x="3" y="14" width="7" height="7" rx="1" />
    <path d="M14 14h3v3h-3zM20 14h1v4h-4v3M14 20h3" />
  </Svg>
);

export const IconCalculator = (p: IconProps) => (
  <Svg {...p}>
    <rect x="4" y="2.5" width="16" height="19" rx="2" />
    <path d="M8 6.5h8M8 11.5h2M14 11.5h2M8 15.5h2M14 15.5h2M8 18.5h8" />
  </Svg>
);

export const IconFileText = mkPath('M14 2.5H6.5A2 2 0 0 0 4.5 4.5v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8zM14 2.5V8h5.5M8.5 13h7M8.5 17h5');

export const IconImage = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <circle cx="8.5" cy="9.5" r="1.5" />
    <path d="m21 15.5-5-5L5 20" />
  </Svg>
);

export const IconTrending = mkPath('M3 17 9 11l4 4 8-8M15 7h6v6');
export const IconCode = mkPath('m8 7-5 5 5 5M16 7l5 5-5 5M13.5 4.5l-3 15');
export const IconShield = mkPath('M12 3 4.5 6.2v5.3c0 5 3.2 8.4 7.5 9.8 4.3-1.4 7.5-4.8 7.5-9.8V6.2L12 3zm-2.5 9.2 1.8 1.8 3.6-3.8');

export const IconTerminal = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="m7 9 3 3-3 3M12.5 15H17" />
  </Svg>
);

export const IconDatabase = (p: IconProps) => (
  <Svg {...p}>
    <ellipse cx="12" cy="5.5" rx="8" ry="3" />
    <path d="M4 5.5v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6M4 11.5v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6" />
  </Svg>
);

export const IconPalette = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3a9 9 0 1 0 0 18h1.5a2.5 2.5 0 0 0 0-5H12a2 2 0 0 1-2-2c0-1.1.9-2 2-2h4a5 5 0 0 0 0-10h-4z" />
    <circle cx="7.5" cy="10.5" r="1" fill="currentColor" />
    <circle cx="10.5" cy="7.5" r="1" fill="currentColor" />
    <circle cx="15" cy="7.5" r="1" fill="currentColor" />
  </Svg>
);

export const IconSearch = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.8-3.8" />
  </Svg>
);

export const IconSun = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </Svg>
);

export const IconMoon = mkPath('M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z');

export const IconCopy = (p: IconProps) => (
  <Svg {...p}>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </Svg>
);

export const IconCheck = mkPath('m5 12.5 4.5 4.5L19 7.5');
export const IconDownload = mkPath('M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2');

export const IconPrinter = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
    <rect x="6" y="14" width="12" height="7" rx="1" />
  </Svg>
);

export const IconPlus = mkPath('M12 5v14M5 12h14');
export const IconTrash = mkPath('M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6');
export const IconRefresh = mkPath('M20 12a8 8 0 1 1-2.34-5.66L20 8.5M20 4v4.5h-4.5');
export const IconMenu = mkPath('M4 7h16M4 12h16M4 17h16');
export const IconClose = mkPath('M18 6 6 18M6 6l12 12');
export const IconArrowRight = mkPath('M5 12h14m-6-6 6 6-6 6');
export const IconAlert = mkPath('M12 3.5 2.8 19.5h18.4L12 3.5zM12 9.5v4.5M12 17h.01');
export const IconUpload = mkPath('M12 15V3m0 0-4 4m4-4 4 4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2');

export const IconBriefcaseFx = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="7" width="18" height="13" rx="2" />
    <path d="M8.5 7V5a1.5 1.5 0 0 1 1.5-1.5h4A1.5 1.5 0 0 1 15.5 5v2M12 10.5v6M10.2 12.2c0-.9.8-1.4 1.8-1.4s1.8.5 1.8 1.3c0 1.6-3.6.9-3.6 2.6 0 .8.8 1.4 1.8 1.4s1.8-.5 1.8-1.3" />
  </Svg>
);

export const IconApiDiff = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="3.5" width="7.5" height="17" rx="1.5" />
    <rect x="13.5" y="3.5" width="7.5" height="17" rx="1.5" />
    <path d="M5.5 8.5h2.5M5.5 12h2.5M16 8.5h2.5M17.25 7.25v2.5M16 14.5h2.5" />
  </Svg>
);

export const IconLink = mkPath('M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11.4 4.5M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 1 0 7.07 7.07l1.42-1.42');

export const IconKeyboard = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2.5" y="5" width="19" height="14" rx="2" />
    <path d="M6.5 9.5h.01M10 9.5h.01M13.5 9.5h.01M17.5 9.5h.01M7 13h.01M10.5 13h.01M14 13h.01M17.5 13h.01M8 16h8" />
  </Svg>
);

export const IconPromptGuard = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3 4.5 6.2v5.3c0 5 3.2 8.4 7.5 9.8 4.3-1.4 7.5-4.8 7.5-9.8V6.2L12 3zm1.5 10.5 2 2" />
    <circle cx="11.5" cy="11.5" r="2.6" />
  </Svg>
);

export const IconGpuChip = (p: IconProps) => (
  <Svg {...p}>
    <rect x="6" y="6" width="12" height="12" rx="2" />
    <rect x="9.5" y="9.5" width="5" height="5" rx="0.75" />
    <path d="M9 2.5V6M15 2.5V6M9 18v3.5M15 18v3.5M2.5 9H6M2.5 15H6M18 9h3.5M18 15h3.5" />
  </Svg>
);

export const IconCarbonLeaf = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3.6 9h16.8M3.6 15h16.8M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18" />
  </Svg>
);

export const IconNetwork = (p: IconProps) => (
  <Svg {...p}>
    <rect x="9" y="3" width="6" height="4.5" rx="1" />
    <rect x="3" y="16.5" width="5.5" height="4.5" rx="1" />
    <rect x="15.5" y="16.5" width="5.5" height="4.5" rx="1" />
    <path d="M12 7.5V12M5.75 16.5V12h12.5v4.5" />
  </Svg>
);

export const IconClock = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3.5 2" />
  </Svg>
);

export const IconGitTag = (p: IconProps) => (
  <Svg {...p}>
    <path d="M20 12.5 11.5 21a2 2 0 0 1-2.8 0L3 15.3V4h11.3L20 9.7a2 2 0 0 1 0 2.8z" />
    <circle cx="8" cy="9" r="1.2" fill="currentColor" />
  </Svg>
);

export const IconBinary = (p: IconProps) => (
  <Svg {...p}>
    <rect x="5" y="4" width="5" height="7" rx="1.5" />
    <path d="M15 4h2v7M14 11h4M5 13h2v7M4 20h4" />
    <rect x="13.5" y="13" width="5" height="7" rx="1.5" />
  </Svg>
);

export const IconLockShield = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3 4.5 6.2v5.3c0 5 3.2 8.4 7.5 9.8 4.3-1.4 7.5-4.8 7.5-9.8V6.2L12 3zm-1.5 8V9.5a1.5 1.5 0 0 1 3 0V11" />
    <rect x="9" y="11" width="6" height="4.5" rx="1" />
  </Svg>
);

export const IconBoxCube = mkPath('M12 3 4 7.5v9L12 21l8-4.5v-9L12 3zm0 9L4 7.5M12 12l8-4.5M12 12v9');

export const IconGraphNode = (p: IconProps) => (
  <Svg {...p}>
    <polygon points="12 3 19.5 7.5 19.5 16.5 12 21 4.5 16.5 4.5 7.5" />
    <path d="M12 3 4.5 16.5h15L12 3z" />
  </Svg>
);

export const IconKeyHash = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="12" r="4" />
    <path d="M12 12h9M17.5 12v3M20.5 12v2.5" />
  </Svg>
);

export const IconBarChart = mkPath('M4 20h16M7 20v-7M12 20V6M17 20v-11');
export const IconCloudServer = mkPath('M7 18h10a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 7.2 8.5 3.5 3.5 0 0 0 7 18z');
export const IconPulse = mkPath('M3 12h4l2.5-6 4 12 2.5-6H21');

export const IconUsersCost = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="9" cy="8" r="3" />
    <path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 11h5M18.5 8.5v5" />
  </Svg>
);

export const IconSwapFx = mkPath('M4 8h14m0 0-3.5-3.5M18 8l-3.5 3.5M20 16H6m0 0 3.5-3.5M6 16l3.5 3.5');
export const IconPieEquity = mkPath('M21 12A9 9 0 1 1 12 3v9zm-6.5-8.5A9 9 0 0 1 20.5 9.5H14.5z');

export const IconGlobeTz = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3a13 13 0 0 1 4 9 13 13 0 0 1-4 9 13 13 0 0 1-4-9 13 13 0 0 1 4-9z" />
  </Svg>
);

export const IconStar = ({ filled = false, ...p }: IconProps & { filled?: boolean }) => (
  <Svg fill={filled ? 'currentColor' : 'none'} {...p}>
    <polygon points="12 3.2 14.7 8.7 20.8 9.6 16.4 13.8 17.4 19.9 12 17 6.6 19.9 7.6 13.8 3.2 9.6 9.3 8.7 12 3.2" />
  </Svg>
);

export const IconApiMock = mkPath('M4 6h16M4 12h10M4 18h7M17 11l3 3-3 3M14 14h6');
export const IconK8sPod = mkPath('M12 3 4 7.5v9L12 21l8-4.5v-9L12 3zm0 4.5 4.5 2.5v4L12 16.5 7.5 14v-4L12 7.5z');
export const IconArchFlow = mkPath('M3 5h6v5H3zm12 0h6v5h-6zM9 14h6v5H9zM9 7.5h6M18 10v2.5a2 2 0 0 1-2 2h-1M6 10v2.5a2 2 0 0 0 2 2h1');
export const IconOauthKey = mkPath('M12 3 4.5 6.2v5.3c0 5 3.2 8.4 7.5 9.8 4.3-1.4 7.5-4.8 7.5-9.8V6.2L12 3zm0 6.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0 4v3');
export const IconContractSow = mkPath('M6 3h9l4 4v14H6V3zm9 0v4h4M9 11h6M9 15h6M9 18.5h4');
export const IconAiToken = mkPath('M12 3v3M12 18v3M3 12h3M18 12h3M6.5 6.5l2 2M15.5 15.5l2 2M17.5 6.5l-2 2M8.5 15.5l-2 2M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z');
export const IconArchAuditor = mkPath('M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3H4V6zm0 5h7v9H6a2 2 0 0 1-2-2v-7zm9 0h7v7a2 2 0 0 1-2 2h-5v-9zm2.5 3.5 1.5 1.5 2.5-2.5');
export const IconChaosSlo = mkPath('M3 19h18M5 16v-4M9.5 16V9M14 16V5M18.5 16v-7M4 8l4.5-2 4.5 3 6-4');

export function ToolIcon({ slug, className = 'w-4 h-4' }: { slug: ToolSlug; className?: string }) {
  switch (slug) {
    case 'vietqr-pro': return <IconQr className={className} />;
    case 'gross-net-vn': return <IconCalculator className={className} />;
    case 'invoice-a4': return <IconFileText className={className} />;
    case 'image-studio': return <IconImage className={className} />;
    case 'finance-lab': return <IconTrending className={className} />;
    case 'freelance-b2b-calc': return <IconBriefcaseFx className={className} />;
    case 'schema-forge': return <IconCode className={className} />;
    case 'crypto-lab': return <IconShield className={className} />;
    case 'regex-lab': return <IconTerminal className={className} />;
    case 'sql-studio': return <IconDatabase className={className} />;
    case 'design-tokens': return <IconPalette className={className} />;
    case 'api-diff-lab': return <IconApiDiff className={className} />;
    case 'prompt-guard-lint': return <IconPromptGuard className={className} />;
    case 'gpu-vram-finops': return <IconGpuChip className={className} />;
    case 'cbam-carbon-calc': return <IconCarbonLeaf className={className} />;
    case 'cidr-subnet-viz': return <IconNetwork className={className} />;
    case 'cron-quartz-sim': return <IconClock className={className} />;
    case 'semver-changelog-lint': return <IconGitTag className={className} />;
    case 'base64-hex-codec': return <IconBinary className={className} />;
    case 'csp-cors-builder': return <IconLockShield className={className} />;
    case 'docker-compose-lint': return <IconBoxCube className={className} />;
    case 'graphql-schema-diff': return <IconGraphNode className={className} />;
    case 'hash-hmac-workbench': return <IconKeyHash className={className} />;
    case 'saas-unit-econ': return <IconBarChart className={className} />;
    case 'cloud-finops-tco': return <IconCloudServer className={className} />;
    case 'sla-uptime-budget': return <IconPulse className={className} />;
    case 'vn-bhxh-si-2026': return <IconUsersCost className={className} />;
    case 'fx-remittance-calc': return <IconSwapFx className={className} />;
    case 'equity-esop-model': return <IconPieEquity className={className} />;
    case 'meeting-tz-overlap': return <IconGlobeTz className={className} />;
    case 'openapi-mock-studio': return <IconApiMock className={className} />;
    case 'k8s-hpa-cost-sim': return <IconK8sPod className={className} />;
    case 'mermaid-arch-studio': return <IconArchFlow className={className} />;
    case 'jwt-oauth-pkce-lab': return <IconOauthKey className={className} />;
    case 'b2b-contract-roi': return <IconContractSow className={className} />;
    case 'ai-agent-token-roi': return <IconAiToken className={className} />;
    case 'arch-auditor': return <IconArchAuditor className={className} />;
    case 'chaos-slo-lab': return <IconChaosSlo className={className} />;
  }
}
