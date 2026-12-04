export type CloudCommitment = 'ON_DEMAND' | '1YR_RI' | '3YR_SP';
export type CloudGpuTier = 'NONE' | 'L40S' | 'H100_80G' | 'B200_192G';
export type ProviderId = 'aws' | 'gcp' | 'azure' | 'baremetal';

export interface CloudFinopsInput {
  vcpuCount: number;
  ramGb: number;
  gpuTier: CloudGpuTier;
  gpuCount: number;
  nvmeStorageTb: number;
  egressTbPerMonth: number;
  k8sClusters: number;
  commitment: CloudCommitment;
  bareMetalOpsFte: number;
  opsMonthlySalaryUsd: number;
}

export interface ProviderTcoBreakdown {
  id: ProviderId;
  name: string;
  computeMonthlyUsd: number;
  gpuMonthlyUsd: number;
  storageMonthlyUsd: number;
  egressMonthlyUsd: number;
  k8sAndOpsMonthlyUsd: number;
  totalMonthlyUsd: number;
  year1TotalUsd: number;
  year2TotalUsd: number;
  year3TotalUsd: number;
  threeYearTcoUsd: number;
  egressSharePct: number;
  savingsVsAwsPct: number;
}

export interface CloudFinopsResult {
  providers: ProviderTcoBreakdown[];
  cheapestProvider: ProviderTcoBreakdown;
  awsBaselineThreeYearUsd: number;
  maxThreeYearSavingsUsd: number;
  bareMetalPaybackMonths: number | null;
}

export interface CloudFinopsPreset {
  id: string;
  labelVi: string;
  labelEn: string;
  input: CloudFinopsInput;
}

export const CLOUD_FINOPS_PRESETS: readonly CloudFinopsPreset[] = [
  {
    id: 'ai-inference-cluster',
    labelVi: 'Cụm AI Inference (4x H100 + 40TB Egress)',
    labelEn: 'AI Inference Cluster (4x H100 + 40TB Egress)',
    input: {
      vcpuCount: 64,
      ramGb: 512,
      gpuTier: 'H100_80G',
      gpuCount: 4,
      nvmeStorageTb: 20,
      egressTbPerMonth: 40,
      k8sClusters: 2,
      commitment: '1YR_RI',
      bareMetalOpsFte: 0.5,
      opsMonthlySalaryUsd: 4500,
    },
  },
  {
    id: 'high-traffic-k8s',
    labelVi: 'K8s Microservices 5,000 RPS (128 vCPU)',
    labelEn: 'High-Traffic K8s Microservices (128 vCPU)',
    input: {
      vcpuCount: 128,
      ramGb: 512,
      gpuTier: 'NONE',
      gpuCount: 0,
      nvmeStorageTb: 12,
      egressTbPerMonth: 65,
      k8sClusters: 3,
      commitment: '3YR_SP',
      bareMetalOpsFte: 0.4,
      opsMonthlySalaryUsd: 4000,
    },
  },
  {
    id: 'frontier-b200-pod',
    labelVi: 'Cụm Blackwell Training (8x B200)',
    labelEn: 'Blackwell Training Pod (8x B200)',
    input: {
      vcpuCount: 192,
      ramGb: 1536,
      gpuTier: 'B200_192G',
      gpuCount: 8,
      nvmeStorageTb: 100,
      egressTbPerMonth: 80,
      k8sClusters: 2,
      commitment: '3YR_SP',
      bareMetalOpsFte: 1.0,
      opsMonthlySalaryUsd: 6000,
    },
  },
];

interface ProviderRates {
  id: ProviderId;
  name: string;
  vcpuHour: number;
  ramGbHour: number;
  gpuHour: Record<CloudGpuTier, number>;
  nvmeTbMonth: number;
  egressGb: number;
  k8sClusterMonth: number;
  discounts: Record<CloudCommitment, number>;
  upfrontCapexPerGpu: Record<CloudGpuTier, number>;
  upfrontCapexPerVcpu: number;
}

const PROVIDER_RATES: readonly ProviderRates[] = [
  {
    id: 'aws',
    name: 'AWS (EKS / EC2)',
    vcpuHour: 0.042,
    ramGbHour: 0.0055,
    gpuHour: { NONE: 0, L40S: 1.85, H100_80G: 3.95, B200_192G: 6.9 },
    nvmeTbMonth: 105,
    egressGb: 0.09,
    k8sClusterMonth: 73,
    discounts: { ON_DEMAND: 1.0, '1YR_RI': 0.66, '3YR_SP': 0.48 },
    upfrontCapexPerGpu: { NONE: 0, L40S: 0, H100_80G: 0, B200_192G: 0 },
    upfrontCapexPerVcpu: 0,
  },
  {
    id: 'gcp',
    name: 'Google Cloud (GKE)',
    vcpuHour: 0.039,
    ramGbHour: 0.0052,
    gpuHour: { NONE: 0, L40S: 1.78, H100_80G: 3.75, B200_192G: 6.65 },
    nvmeTbMonth: 96,
    egressGb: 0.085,
    k8sClusterMonth: 74,
    discounts: { ON_DEMAND: 1.0, '1YR_RI': 0.64, '3YR_SP': 0.46 },
    upfrontCapexPerGpu: { NONE: 0, L40S: 0, H100_80G: 0, B200_192G: 0 },
    upfrontCapexPerVcpu: 0,
  },
  {
    id: 'azure',
    name: 'Microsoft Azure (AKS)',
    vcpuHour: 0.043,
    ramGbHour: 0.0056,
    gpuHour: { NONE: 0, L40S: 1.9, H100_80G: 4.1, B200_192G: 7.1 },
    nvmeTbMonth: 112,
    egressGb: 0.087,
    k8sClusterMonth: 73,
    discounts: { ON_DEMAND: 1.0, '1YR_RI': 0.67, '3YR_SP': 0.49 },
    upfrontCapexPerGpu: { NONE: 0, L40S: 0, H100_80G: 0, B200_192G: 0 },
    upfrontCapexPerVcpu: 0,
  },
  {
    id: 'baremetal',
    name: 'Bare-Metal / Colo K8s',
    vcpuHour: 0.009,
    ramGbHour: 0.0012,
    gpuHour: { NONE: 0, L40S: 0.58, H100_80G: 1.38, B200_192G: 2.35 },
    nvmeTbMonth: 18,
    egressGb: 0.002,
    k8sClusterMonth: 0,
    discounts: { ON_DEMAND: 1.0, '1YR_RI': 0.94, '3YR_SP': 0.88 },
    upfrontCapexPerGpu: { NONE: 0, L40S: 9500, H100_80G: 29000, B200_192G: 44000 },
    upfrontCapexPerVcpu: 95,
  },
];

const HOURS_PER_MONTH = 730;

export function calculateCloudFinopsTco(input: CloudFinopsInput): CloudFinopsResult {
  const vcpus = Math.max(0, input.vcpuCount);
  const ram = Math.max(0, input.ramGb);
  const gpus = input.gpuTier === 'NONE' ? 0 : Math.max(0, input.gpuCount);
  const nvmeTb = Math.max(0, input.nvmeStorageTb);
  const egressGb = Math.max(0, input.egressTbPerMonth) * 1024;
  const clusters = Math.max(0, input.k8sClusters);

  const rawList: ProviderTcoBreakdown[] = PROVIDER_RATES.map((rate) => {
    const disc = rate.discounts[input.commitment];
    const computeMonthly = (vcpus * rate.vcpuHour + ram * rate.ramGbHour) * HOURS_PER_MONTH * disc;
    const gpuMonthly = gpus * rate.gpuHour[input.gpuTier] * HOURS_PER_MONTH * disc;
    const storageMonthly = nvmeTb * rate.nvmeTbMonth;
    const egressMonthly = egressGb * rate.egressGb;
    const opsMonthly =
      rate.id === 'baremetal'
        ? Math.max(0, input.bareMetalOpsFte) * Math.max(0, input.opsMonthlySalaryUsd)
        : clusters * rate.k8sClusterMonth;

    const totalMonthly = computeMonthly + gpuMonthly + storageMonthly + egressMonthly + opsMonthly;
    const totalMonthlyRounded = Math.round(totalMonthly);
    const threeYearTco = totalMonthlyRounded * 36;
    const egressSharePct = totalMonthly > 0 ? (egressMonthly / totalMonthly) * 100 : 0;

    return {
      id: rate.id,
      name: rate.name,
      computeMonthlyUsd: Math.round(computeMonthly),
      gpuMonthlyUsd: Math.round(gpuMonthly),
      storageMonthlyUsd: Math.round(storageMonthly),
      egressMonthlyUsd: Math.round(egressMonthly),
      k8sAndOpsMonthlyUsd: Math.round(opsMonthly),
      totalMonthlyUsd: totalMonthlyRounded,
      year1TotalUsd: totalMonthlyRounded * 12,
      year2TotalUsd: totalMonthlyRounded * 24,
      year3TotalUsd: threeYearTco,
      threeYearTcoUsd: threeYearTco,
      egressSharePct: Number(egressSharePct.toFixed(1)),
      savingsVsAwsPct: 0,
    };
  });

  const awsRow = rawList.find((p) => p.id === 'aws')!;
  const providers = rawList.map((p) => ({
    ...p,
    savingsVsAwsPct:
      awsRow.threeYearTcoUsd > 0
        ? Number((((awsRow.threeYearTcoUsd - p.threeYearTcoUsd) / awsRow.threeYearTcoUsd) * 100).toFixed(1))
        : 0,
  }));

  const sorted = [...providers].sort((a, b) => a.threeYearTcoUsd - b.threeYearTcoUsd);
  const cheapestProvider = sorted[0];

  // Estimate CapEx payback if purchasing Bare-Metal hardware outright vs AWS monthly run rate
  const bmRates = PROVIDER_RATES.find((r) => r.id === 'baremetal')!;
  const bmRow = providers.find((p) => p.id === 'baremetal')!;
  const estCapex = gpus * bmRates.upfrontCapexPerGpu[input.gpuTier] + vcpus * bmRates.upfrontCapexPerVcpu;
  const bmColoOpexMonthly = bmRow.storageMonthlyUsd + bmRow.egressMonthlyUsd + bmRow.k8sAndOpsMonthlyUsd + (gpus * 220 + vcpus * 3);
  const monthlyDeltaVsAws = awsRow.totalMonthlyUsd - bmColoOpexMonthly;
  const bareMetalPaybackMonths =
    estCapex > 0 && monthlyDeltaVsAws > 0 ? Number((estCapex / monthlyDeltaVsAws).toFixed(1)) : null;

  return {
    providers,
    cheapestProvider,
    awsBaselineThreeYearUsd: awsRow.threeYearTcoUsd,
    maxThreeYearSavingsUsd: Math.max(0, awsRow.threeYearTcoUsd - cheapestProvider.threeYearTcoUsd),
    bareMetalPaybackMonths,
  };
}
