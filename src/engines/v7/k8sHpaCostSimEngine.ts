export type K8sCloudProvider = 'aws-eks' | 'gcp-gke';
export type K8sPricingTier = 'on-demand' | 'savings-1yr' | 'spot';

export interface NodeInstanceProfile {
  id: string;
  provider: K8sCloudProvider;
  label: string;
  vcpu: number;
  ramGib: number;
  hourlyOnDemandUsd: number;
}

export const K8S_NODE_PROFILES: readonly NodeInstanceProfile[] = [
  { id: 'aws-m7i-xl', provider: 'aws-eks', label: 'AWS m7i.xlarge (4 vCPU / 16 GiB)', vcpu: 4, ramGib: 16, hourlyOnDemandUsd: 0.2016 },
  { id: 'aws-c7g-2xl', provider: 'aws-eks', label: 'AWS c7g.2xlarge Graviton3 (8 vCPU / 16 GiB)', vcpu: 8, ramGib: 16, hourlyOnDemandUsd: 0.29 },
  { id: 'aws-r7i-2xl', provider: 'aws-eks', label: 'AWS r7i.2xlarge Mem-Opt (8 vCPU / 64 GiB)', vcpu: 8, ramGib: 64, hourlyOnDemandUsd: 0.5292 },
  { id: 'gcp-n2-std4', provider: 'gcp-gke', label: 'GKE n2-standard-4 (4 vCPU / 16 GiB)', vcpu: 4, ramGib: 16, hourlyOnDemandUsd: 0.1942 },
  { id: 'gcp-c3-std8', provider: 'gcp-gke', label: 'GKE c3-standard-8 (8 vCPU / 32 GiB)', vcpu: 8, ramGib: 32, hourlyOnDemandUsd: 0.391 },
  { id: 'gcp-e2-std4', provider: 'gcp-gke', label: 'GKE e2-standard-4 Cost-Opt (4 vCPU / 16 GiB)', vcpu: 4, ramGib: 16, hourlyOnDemandUsd: 0.134 },
];

export interface K8sSimInput {
  workloadName: string;
  baselineRps: number;
  peakBurstRps: number;
  burstStartMin: number;
  burstDurationMin: number;
  cpuRequestMillicores: number;
  cpuLimitMillicores: number;
  memRequestMiB: number;
  memLimitMiB: number;
  cpuPerRpsMillicores: number;
  baseMemMiB: number;
  memPerRpsMiB: number;
  memLeakMiBPerMin: number;
  podColdStartSec: number;
  minReplicas: number;
  maxReplicas: number;
  targetCpuUtilizationPct: number;
  scaleDownStabilizationSec: number;
  nodeProfileId: string;
  pricingTier: K8sPricingTier;
}

export interface K8sSimTick {
  minute: number;
  rps: number;
  desiredReplicas: number;
  readyReplicas: number;
  pendingReplicas: number;
  cpuPerPodMillicores: number;
  cpuUtilizationPct: number;
  cpuThrottledPct: number;
  memPerPodMiB: number;
  memUtilizationPct: number;
  oomKillEvent: boolean;
  nodesRequired: number;
  hourlyCostUsd: number;
}

export interface VpaRecommendation {
  recommendedCpuRequestMillicores: number;
  recommendedCpuLimitMillicores: number;
  recommendedMemRequestMiB: number;
  recommendedMemLimitMiB: number;
  recommendedMinReplicas: number;
  recommendedMaxReplicas: number;
  projectedMonthlyCostUsd: number;
  monthlySavingsUsd: number;
  eliminatesOomKills: boolean;
  eliminatesThrottling: boolean;
}

export interface K8sSimResult {
  ticks: K8sSimTick[];
  nodeProfile: NodeInstanceProfile;
  allocatableCpuPerNodeMillicores: number;
  allocatableMemPerNodeMiB: number;
  maxPodsPerNode: number;
  peakDesiredReplicas: number;
  peakReadyReplicas: number;
  baselineNodes: number;
  peakNodes: number;
  avgNodes: number;
  hourlyAvgCostUsd: number;
  hourlyPeakCostUsd: number;
  monthlyEstimatedCostUsd: number;
  controlPlaneMonthlyUsd: number;
  totalOomKills: number;
  throttledMinutes: number;
  coldStartDegradedMinutes: number;
  avgClusterSlackPct: number;
  stabilityGrade: 'A' | 'B' | 'C' | 'D' | 'F';
  vpa: VpaRecommendation;
  hpaYaml: string;
  vpaYaml: string;
}

export interface K8sSimPreset {
  id: string;
  labelVi: string;
  labelEn: string;
  input: K8sSimInput;
}

export const K8S_SIM_PRESETS: readonly K8sSimPreset[] = [
  {
    id: 'flash-sale-burst',
    labelVi: 'Flash Sale Burst (.NET 10 Checkout)',
    labelEn: 'Flash Sale Burst (.NET 10 Checkout)',
    input: {
      workloadName: 'checkout-api',
      baselineRps: 450,
      peakBurstRps: 3600,
      burstStartMin: 12,
      burstDurationMin: 18,
      cpuRequestMillicores: 500,
      cpuLimitMillicores: 800,
      memRequestMiB: 512,
      memLimitMiB: 1024,
      cpuPerRpsMillicores: 2.2,
      baseMemMiB: 280,
      memPerRpsMiB: 1.1,
      memLeakMiBPerMin: 0,
      podColdStartSec: 45,
      minReplicas: 3,
      maxReplicas: 24,
      targetCpuUtilizationPct: 70,
      scaleDownStabilizationSec: 300,
      nodeProfileId: 'aws-m7i-xl',
      pricingTier: 'on-demand',
    },
  },
  {
    id: 'oomkill-memory-leak',
    labelVi: 'Cảnh Báo OOMKill (Worker Rò Bộ Nhớ)',
    labelEn: 'OOMKill Cascade (Leaky Worker)',
    input: {
      workloadName: 'pdf-render-worker',
      baselineRps: 180,
      peakBurstRps: 720,
      burstStartMin: 10,
      burstDurationMin: 20,
      cpuRequestMillicores: 400,
      cpuLimitMillicores: 700,
      memRequestMiB: 512,
      memLimitMiB: 768,
      cpuPerRpsMillicores: 3.5,
      baseMemMiB: 380,
      memPerRpsMiB: 2.4,
      memLeakMiBPerMin: 14,
      podColdStartSec: 60,
      minReplicas: 2,
      maxReplicas: 12,
      targetCpuUtilizationPct: 75,
      scaleDownStabilizationSec: 300,
      nodeProfileId: 'gcp-n2-std4',
      pricingTier: 'on-demand',
    },
  },
  {
    id: 'rightsized-graviton-spot',
    labelVi: 'Tối Ưu VPA + AWS Graviton3 Spot',
    labelEn: 'Right-Sized VPA + AWS Graviton3 Spot',
    input: {
      workloadName: 'inventory-grpc',
      baselineRps: 800,
      peakBurstRps: 2400,
      burstStartMin: 15,
      burstDurationMin: 15,
      cpuRequestMillicores: 750,
      cpuLimitMillicores: 1500,
      memRequestMiB: 768,
      memLimitMiB: 1536,
      cpuPerRpsMillicores: 1.8,
      baseMemMiB: 240,
      memPerRpsMiB: 0.7,
      memLeakMiBPerMin: 0,
      podColdStartSec: 18,
      minReplicas: 4,
      maxReplicas: 18,
      targetCpuUtilizationPct: 65,
      scaleDownStabilizationSec: 240,
      nodeProfileId: 'aws-c7g-2xl',
      pricingTier: 'spot',
    },
  },
  {
    id: 'ai-gateway-gke',
    labelVi: 'AI Agent Gateway (GKE C3 + 1-Yr CUD)',
    labelEn: 'AI Agent Gateway (GKE C3 + 1-Yr CUD)',
    input: {
      workloadName: 'rag-orchestrator',
      baselineRps: 300,
      peakBurstRps: 1900,
      burstStartMin: 14,
      burstDurationMin: 16,
      cpuRequestMillicores: 1000,
      cpuLimitMillicores: 2000,
      memRequestMiB: 1536,
      memLimitMiB: 3072,
      cpuPerRpsMillicores: 4.0,
      baseMemMiB: 720,
      memPerRpsMiB: 3.1,
      memLeakMiBPerMin: 0,
      podColdStartSec: 35,
      minReplicas: 3,
      maxReplicas: 20,
      targetCpuUtilizationPct: 70,
      scaleDownStabilizationSec: 300,
      nodeProfileId: 'gcp-c3-std8',
      pricingTier: 'savings-1yr',
    },
  },
];

function getPricingMultiplier(tier: K8sPricingTier): number {
  if (tier === 'spot') return 0.35;
  if (tier === 'savings-1yr') return 0.68;
  return 1.0;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function roundUp(val: number, step: number): number {
  return Math.ceil(val / step) * step;
}

function computeNodesForReplicas(
  replicas: number,
  cpuReq: number,
  memReqMiB: number,
  allocCpu: number,
  allocMemMiB: number,
): number {
  const byCpu = Math.max(1, Math.floor(allocCpu / Math.max(50, cpuReq)));
  const byMem = Math.max(1, Math.floor(allocMemMiB / Math.max(64, memReqMiB)));
  const podsPerNode = Math.max(1, Math.min(byCpu, byMem, 110));
  return Math.max(1, Math.ceil(replicas / podsPerNode));
}

export function simulateK8sHpaCost(raw: K8sSimInput): K8sSimResult {
  const nodeProfile = K8S_NODE_PROFILES.find((n) => n.id === raw.nodeProfileId) ?? K8S_NODE_PROFILES[0];
  const minRep = Math.max(1, Math.round(raw.minReplicas));
  const maxRep = Math.max(minRep, Math.round(raw.maxReplicas));
  const cpuReq = Math.max(50, raw.cpuRequestMillicores);
  const cpuLim = Math.max(cpuReq, raw.cpuLimitMillicores);
  const memReq = Math.max(64, raw.memRequestMiB);
  const memLim = Math.max(memReq, raw.memLimitMiB);
  const targetCpuPct = clamp(raw.targetCpuUtilizationPct, 20, 95);
  const coldStartMin = Math.max(0, raw.podColdStartSec / 60);
  const scaleDownWindowMin = Math.max(1, Math.round(raw.scaleDownStabilizationSec / 60));

  // Kubelet / OS / DaemonSet reservation (~10% CPU, ~12% RAM)
  const allocatableCpuPerNodeMillicores = Math.round(nodeProfile.vcpu * 1000 * 0.9);
  const allocatableMemPerNodeMiB = Math.round(nodeProfile.ramGib * 1024 * 0.88);
  const maxPodsPerNode = Math.max(
    1,
    Math.min(
      Math.floor(allocatableCpuPerNodeMillicores / cpuReq),
      Math.floor(allocatableMemPerNodeMiB / memReq),
      110,
    ),
  );

  const priceMult = getPricingMultiplier(raw.pricingTier);
  const nodeHourlyUsd = nodeProfile.hourlyOnDemandUsd * priceMult;
  const controlPlaneHourlyUsd = 0.1; // Standard EKS / GKE cluster fee ($0.10/hr)
  const horizonMin = 60;

  // Pending pod arrival queue: array of { readyAtMin, count }
  const pendingQueue: Array<{ readyAtMin: number; count: number }> = [];
  const desiredHistory: number[] = [];

  let readyReplicas = minRep;
  let desiredReplicas = minRep;
  let leakAgeMinutes = 0;

  const ticks: K8sSimTick[] = [];
  let totalOomKills = 0;
  let throttledMinutes = 0;
  let coldStartDegradedMinutes = 0;
  let slackSum = 0;

  for (let m = 0; m < horizonMin; m += 1) {
    // Activate pods whose cold-start completed
    for (let i = pendingQueue.length - 1; i >= 0; i -= 1) {
      if (pendingQueue[i].readyAtMin <= m) {
        readyReplicas += pendingQueue[i].count;
        pendingQueue.splice(i, 1);
      }
    }

    // Smooth burst envelope with 2-minute ramp-up & 3-minute ramp-down
    let rps = raw.baselineRps;
    const burstEnd = raw.burstStartMin + raw.burstDurationMin;
    if (m >= raw.burstStartMin && m < burstEnd) {
      const rampIn = Math.min(1, (m - raw.burstStartMin + 1) / 2);
      rps = raw.baselineRps + (raw.peakBurstRps - raw.baselineRps) * rampIn;
    } else if (m >= burstEnd && m < burstEnd + 3) {
      const rampOut = Math.max(0, 1 - (m - burstEnd + 1) / 3);
      rps = raw.baselineRps + (raw.peakBurstRps - raw.baselineRps) * rampOut;
    }
    rps = Math.max(1, Math.round(rps));

    const effectiveReady = Math.max(1, readyReplicas);
    const rpsPerPod = rps / effectiveReady;
    const cpuPerPodDemand = Math.round(rpsPerPod * raw.cpuPerRpsMillicores);
    const cpuUtilPct = Math.round((cpuPerPodDemand / cpuReq) * 100);
    const throttledPct =
      cpuPerPodDemand > cpuLim
        ? Math.round(((cpuPerPodDemand - cpuLim) / cpuPerPodDemand) * 100)
        : 0;

    leakAgeMinutes += 1;
    const memPerPodDemand = Math.round(
      raw.baseMemMiB + rpsPerPod * raw.memPerRpsMiB + leakAgeMinutes * Math.max(0, raw.memLeakMiBPerMin),
    );
    const memUtilPct = Math.round((memPerPodDemand / memLim) * 100);
    const oomKillEvent = memPerPodDemand > memLim;

    if (oomKillEvent) {
      totalOomKills += Math.max(1, Math.round(effectiveReady * 0.35));
      // Pod restarts reset leak age partially
      leakAgeMinutes = 0;
    }
    if (throttledPct > 0) throttledMinutes += 1;

    // Kubernetes HPA formula: desired = ceil(currentReady * (currentCpuUtil / targetCpuUtil))
    const rawDesired = clamp(
      Math.ceil(effectiveReady * (cpuUtilPct / targetCpuPct)),
      minRep,
      maxRep,
    );
    desiredHistory.push(rawDesired);

    // Apply scale-down stabilization window (take max recommendation over last N minutes)
    const windowSlice = desiredHistory.slice(Math.max(0, desiredHistory.length - scaleDownWindowMin));
    const stabilizedDesired = rawDesired < desiredReplicas ? Math.max(...windowSlice) : rawDesired;

    const currentTotalPlanned = readyReplicas + pendingQueue.reduce((acc, p) => acc + p.count, 0);
    if (stabilizedDesired > currentTotalPlanned) {
      const toAdd = stabilizedDesired - currentTotalPlanned;
      if (coldStartMin <= 0.1) {
        readyReplicas += toAdd;
      } else {
        pendingQueue.push({ readyAtMin: m + Math.ceil(coldStartMin), count: toAdd });
      }
    } else if (stabilizedDesired < currentTotalPlanned) {
      let toRemove = currentTotalPlanned - stabilizedDesired;
      while (toRemove > 0 && pendingQueue.length > 0) {
        const last = pendingQueue[pendingQueue.length - 1];
        const take = Math.min(toRemove, last.count);
        last.count -= take;
        toRemove -= take;
        if (last.count <= 0) pendingQueue.pop();
      }
      if (toRemove > 0) {
        readyReplicas = Math.max(minRep, readyReplicas - toRemove);
      }
    }

    desiredReplicas = stabilizedDesired;
    const pendingReplicas = pendingQueue.reduce((acc, p) => acc + p.count, 0);
    if (pendingReplicas > 0 && cpuUtilPct > targetCpuPct + 10) {
      coldStartDegradedMinutes += 1;
    }

    const totalScheduledPods = readyReplicas + pendingReplicas;
    const nodesRequired = computeNodesForReplicas(
      totalScheduledPods,
      cpuReq,
      memReq,
      allocatableCpuPerNodeMillicores,
      allocatableMemPerNodeMiB,
    );

    const hourlyCostUsd = Number((nodesRequired * nodeHourlyUsd + controlPlaneHourlyUsd).toFixed(4));
    const allocatedCpu = nodesRequired * allocatableCpuPerNodeMillicores;
    const usedCpu = Math.min(allocatedCpu, totalScheduledPods * cpuPerPodDemand);
    const slackPct = allocatedCpu > 0 ? Math.max(0, ((allocatedCpu - usedCpu) / allocatedCpu) * 100) : 0;
    slackSum += slackPct;

    ticks.push({
      minute: m,
      rps,
      desiredReplicas,
      readyReplicas,
      pendingReplicas,
      cpuPerPodMillicores: cpuPerPodDemand,
      cpuUtilizationPct: cpuUtilPct,
      cpuThrottledPct: throttledPct,
      memPerPodMiB: memPerPodDemand,
      memUtilizationPct: memUtilPct,
      oomKillEvent,
      nodesRequired,
      hourlyCostUsd,
    });
  }

  const peakDesiredReplicas = Math.max(...ticks.map((t) => t.desiredReplicas));
  const peakReadyReplicas = Math.max(...ticks.map((t) => t.readyReplicas));
  const baselineNodes = ticks[0]?.nodesRequired ?? 1;
  const peakNodes = Math.max(...ticks.map((t) => t.nodesRequired));
  const avgNodes = Number((ticks.reduce((s, t) => s + t.nodesRequired, 0) / ticks.length).toFixed(2));
  const hourlyAvgCostUsd = Number((avgNodes * nodeHourlyUsd + controlPlaneHourlyUsd).toFixed(3));
  const hourlyPeakCostUsd = Number((peakNodes * nodeHourlyUsd + controlPlaneHourlyUsd).toFixed(3));
  const monthlyEstimatedCostUsd = Math.round(hourlyAvgCostUsd * 730);
  const controlPlaneMonthlyUsd = Math.round(controlPlaneHourlyUsd * 730);
  const avgClusterSlackPct = Math.round(slackSum / ticks.length);

  // Stability grading
  let score = 100;
  if (totalOomKills > 0) score -= Math.min(55, 25 + totalOomKills * 4);
  if (throttledMinutes > 0) score -= Math.min(30, throttledMinutes * 2);
  if (coldStartDegradedMinutes > 3) score -= Math.min(20, (coldStartDegradedMinutes - 2) * 2);
  const stabilityGrade: K8sSimResult['stabilityGrade'] =
    score >= 90 ? 'A' : score >= 78 ? 'B' : score >= 62 ? 'C' : score >= 45 ? 'D' : 'F';

  // VPA Right-Sizing Recommendation
  const p95Cpu = Math.max(...ticks.map((t) => t.cpuPerPodMillicores));
  const p95Mem = Math.max(...ticks.map((t) => t.memPerPodMiB));
  const recCpuReq = Math.max(100, roundUp(Math.min(p95Cpu * 0.85, (raw.baselineRps * raw.cpuPerRpsMillicores) / minRep * 1.15), 50));
  const recCpuLim = Math.max(recCpuReq * 2, roundUp(p95Cpu * 1.25, 100));
  const recMemReq = Math.max(128, roundUp(p95Mem * 1.1, 64));
  const recMemLim = Math.max(recMemReq + 128, roundUp(p95Mem * 1.35, 128));
  const recMinRep = Math.max(2, Math.ceil((raw.baselineRps * raw.cpuPerRpsMillicores) / (recCpuReq * (targetCpuPct / 100))));
  const recMaxRep = Math.max(recMinRep + 2, Math.ceil((raw.peakBurstRps * raw.cpuPerRpsMillicores) / (recCpuReq * (targetCpuPct / 100))));

  const recAvgPods = recMinRep + (recMaxRep - recMinRep) * (raw.burstDurationMin / horizonMin);
  const recNodes = computeNodesForReplicas(
    Math.ceil(recAvgPods),
    recCpuReq,
    recMemReq,
    allocatableCpuPerNodeMillicores,
    allocatableMemPerNodeMiB,
  );
  const projectedMonthlyCostUsd = Math.round((recNodes * nodeHourlyUsd + controlPlaneHourlyUsd) * 730);
  const monthlySavingsUsd = monthlyEstimatedCostUsd - projectedMonthlyCostUsd;

  const vpa: VpaRecommendation = {
    recommendedCpuRequestMillicores: recCpuReq,
    recommendedCpuLimitMillicores: recCpuLim,
    recommendedMemRequestMiB: recMemReq,
    recommendedMemLimitMiB: recMemLim,
    recommendedMinReplicas: recMinRep,
    recommendedMaxReplicas: recMaxRep,
    projectedMonthlyCostUsd,
    monthlySavingsUsd,
    eliminatesOomKills: recMemLim > p95Mem,
    eliminatesThrottling: recCpuLim >= p95Cpu,
  };

  const safeName = raw.workloadName.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-') || 'app-api';
  const hpaYaml = `apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: ${safeName}-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: ${safeName}
  minReplicas: ${recMinRep}
  maxReplicas: ${recMaxRep}
  behavior:
    scaleUp:
      stabilizationWindowSeconds: 0
      policies:
        - type: Percent
          value: 100
          periodSeconds: 30
    scaleDown:
      stabilizationWindowSeconds: ${raw.scaleDownStabilizationSec}
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: ${targetCpuPct}`;

  const vpaYaml = `apiVersion: autoscaling.k8s.io/v1
kind: VerticalPodAutoscaler
metadata:
  name: ${safeName}-vpa
spec:
  targetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: ${safeName}
  updatePolicy:
    updateMode: "Off" # Recommendation mode alongside HPA
  resourcePolicy:
    containerPolicies:
      - containerName: "*"
        minAllowed:
          cpu: "${recCpuReq}m"
          memory: "${recMemReq}Mi"
        maxAllowed:
          cpu: "${recCpuLim}m"
          memory: "${recMemLim}Mi"`;

  return {
    ticks,
    nodeProfile,
    allocatableCpuPerNodeMillicores,
    allocatableMemPerNodeMiB,
    maxPodsPerNode,
    peakDesiredReplicas,
    peakReadyReplicas,
    baselineNodes,
    peakNodes,
    avgNodes,
    hourlyAvgCostUsd,
    hourlyPeakCostUsd,
    monthlyEstimatedCostUsd,
    controlPlaneMonthlyUsd,
    totalOomKills,
    throttledMinutes,
    coldStartDegradedMinutes,
    avgClusterSlackPct,
    stabilityGrade,
    vpa,
    hpaYaml,
    vpaYaml,
  };
}
