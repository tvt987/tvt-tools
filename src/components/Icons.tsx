import type { SVGProps } from 'react';
import type { ToolSlug } from '../i18n/toolsMeta';

type IconProps = SVGProps<SVGSVGElement>;

const base: IconProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
};

export function IconGrid(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}

export function IconQr(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <path d="M14 14h3v3h-3zM20 14h1v4h-4v3M14 20h3" />
    </svg>
  );
}

export function IconCalculator(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="4" y="2.5" width="16" height="19" rx="2" />
      <path d="M8 6.5h8M8 11.5h2M14 11.5h2M8 15.5h2M14 15.5h2M8 18.5h8" />
    </svg>
  );
}

export function IconFileText(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M14 2.5H6.5A2 2 0 0 0 4.5 4.5v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8z" />
      <path d="M14 2.5V8h5.5M8.5 13h7M8.5 17h5" />
    </svg>
  );
}

export function IconImage(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="m21 15.5-5-5L5 20" />
    </svg>
  );
}

export function IconTrending(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M3 17 9 11l4 4 8-8" />
      <path d="M15 7h6v6" />
    </svg>
  );
}

export function IconCode(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.5 4.5l-3 15" />
    </svg>
  );
}

export function IconShield(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 3 4.5 6.2v5.3c0 5 3.2 8.4 7.5 9.8 4.3-1.4 7.5-4.8 7.5-9.8V6.2L12 3z" />
      <path d="m9.5 12.2 1.8 1.8 3.6-3.8" />
    </svg>
  );
}

export function IconTerminal(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="m7 9 3 3-3 3M12.5 15H17" />
    </svg>
  );
}

export function IconDatabase(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <ellipse cx="12" cy="5.5" rx="8" ry="3" />
      <path d="M4 5.5v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6" />
      <path d="M4 11.5v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6" />
    </svg>
  );
}

export function IconPalette(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 3a9 9 0 1 0 0 18h1.5a2.5 2.5 0 0 0 0-5H12a2 2 0 0 1-2-2c0-1.1.9-2 2-2h4a5 5 0 0 0 0-10h-4z" />
      <circle cx="7.5" cy="10.5" r="1" fill="currentColor" />
      <circle cx="10.5" cy="7.5" r="1" fill="currentColor" />
      <circle cx="15" cy="7.5" r="1" fill="currentColor" />
    </svg>
  );
}

export function IconSearch(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.8-3.8" />
    </svg>
  );
}

export function IconSun(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

export function IconMoon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" />
    </svg>
  );
}

export function IconCopy(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

export function IconCheck(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

export function IconDownload(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </svg>
  );
}

export function IconPrinter(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <rect x="6" y="14" width="12" height="7" rx="1" />
    </svg>
  );
}

export function IconPlus(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function IconTrash(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6" />
    </svg>
  );
}

export function IconRefresh(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M20 12a8 8 0 1 1-2.34-5.66L20 8.5M20 4v4.5h-4.5" />
    </svg>
  );
}

export function IconMenu(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

export function IconClose(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

export function IconArrowRight(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M5 12h14m-6-6 6 6-6 6" />
    </svg>
  );
}

export function IconAlert(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 3.5 2.8 19.5h18.4L12 3.5z" />
      <path d="M12 9.5v4.5M12 17h.01" />
    </svg>
  );
}

export function IconUpload(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 15V3m0 0-4 4m4-4 4 4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </svg>
  );
}

export function IconBriefcaseFx(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M8.5 7V5a1.5 1.5 0 0 1 1.5-1.5h4A1.5 1.5 0 0 1 15.5 5v2" />
      <path d="M12 10.5v6M10.2 12.2c0-.9.8-1.4 1.8-1.4s1.8.5 1.8 1.3c0 1.6-3.6.9-3.6 2.6 0 .8.8 1.4 1.8 1.4s1.8-.5 1.8-1.3" />
    </svg>
  );
}

export function IconApiDiff(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="3.5" width="7.5" height="17" rx="1.5" />
      <rect x="13.5" y="3.5" width="7.5" height="17" rx="1.5" />
      <path d="M5.5 8.5h2.5M5.5 12h2.5M16 8.5h2.5M17.25 7.25v2.5M16 14.5h2.5" />
    </svg>
  );
}

export function IconLink(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11.4 4.5" />
      <path d="M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 1 0 7.07 7.07l1.42-1.42" />
    </svg>
  );
}

export function IconKeyboard(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="2.5" y="5" width="19" height="14" rx="2" />
      <path d="M6.5 9.5h.01M10 9.5h.01M13.5 9.5h.01M17.5 9.5h.01M7 13h.01M10.5 13h.01M14 13h.01M17 13h.01M8 16h8" />
    </svg>
  );
}

export function IconPromptGuard(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 3 4.5 6.2v5.3c0 5 3.2 8.4 7.5 9.8 4.3-1.4 7.5-4.8 7.5-9.8V6.2L12 3z" />
      <circle cx="11.5" cy="11.5" r="2.6" />
      <path d="m13.5 13.5 2 2" />
    </svg>
  );
}

export function IconGpuChip(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="6" y="6" width="12" height="12" rx="2" />
      <rect x="9.5" y="9.5" width="5" height="5" rx="0.75" />
      <path d="M9 2.5V6M15 2.5V6M9 18v3.5M15 18v3.5M2.5 9H6M2.5 15H6M18 9h3.5M18 15h3.5" />
    </svg>
  );
}

export function IconCarbonLeaf(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3.6 9h16.8M3.6 15h16.8M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18" />
    </svg>
  );
}

export function IconNetwork(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="9" y="3" width="6" height="4.5" rx="1" />
      <rect x="3" y="16.5" width="5.5" height="4.5" rx="1" />
      <rect x="15.5" y="16.5" width="5.5" height="4.5" rx="1" />
      <path d="M12 7.5V12M5.75 16.5V12h12.5v4.5" />
    </svg>
  );
}

export function IconClock(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </svg>
  );
}

export function IconGitTag(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M20 12.5 11.5 21a2 2 0 0 1-2.8 0L3 15.3V4h11.3L20 9.7a2 2 0 0 1 0 2.8z" />
      <circle cx="8" cy="9" r="1.2" fill="currentColor" />
    </svg>
  );
}

export function IconBinary(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="5" y="4" width="5" height="7" rx="1.5" />
      <path d="M15 4h2v7M14 11h4M5 13h2v7M4 20h4" />
      <rect x="13.5" y="13" width="5" height="7" rx="1.5" />
    </svg>
  );
}

export function IconLockShield(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 3 4.5 6.2v5.3c0 5 3.2 8.4 7.5 9.8 4.3-1.4 7.5-4.8 7.5-9.8V6.2L12 3z" />
      <rect x="9" y="11" width="6" height="4.5" rx="1" />
      <path d="M10.5 11V9.5a1.5 1.5 0 0 1 3 0V11" />
    </svg>
  );
}

export function IconBoxCube(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3z" />
      <path d="M12 12 4 7.5M12 12l8-4.5M12 12v9" />
    </svg>
  );
}

export function IconGraphNode(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <polygon points="12 3 19.5 7.5 19.5 16.5 12 21 4.5 16.5 4.5 7.5" />
      <path d="M12 3 4.5 16.5h15L12 3z" />
    </svg>
  );
}

export function IconKeyHash(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="8" cy="12" r="4" />
      <path d="M12 12h9M17.5 12v3M20.5 12v2.5" />
    </svg>
  );
}

export function IconBarChart(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 20h16M7 20v-7M12 20V6M17 20v-11" />
    </svg>
  );
}

export function IconCloudServer(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M7 18h10a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 7.2 8.5 3.5 3.5 0 0 0 7 18z" />
    </svg>
  );
}

export function IconPulse(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M3 12h4l2.5-6 4 12 2.5-6H21" />
    </svg>
  );
}

export function IconUsersCost(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 11h5M18.5 8.5v5" />
    </svg>
  );
}

export function IconSwapFx(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 8h14m0 0-3.5-3.5M18 8l-3.5 3.5M20 16H6m0 0 3.5-3.5M6 16l3.5 3.5" />
    </svg>
  );
}

export function IconPieEquity(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M21 12A9 9 0 1 1 12 3v9z" />
      <path d="M14.5 3.5A9 9 0 0 1 20.5 9.5H14.5z" />
    </svg>
  );
}

export function IconGlobeTz(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a13 13 0 0 1 4 9 13 13 0 0 1-4 9 13 13 0 0 1-4-9 13 13 0 0 1 4-9z" />
    </svg>
  );
}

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
  }
}
