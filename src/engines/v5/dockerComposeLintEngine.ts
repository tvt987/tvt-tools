export type LintTarget = 'dockerfile' | 'compose';
export type LintSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface DockerLintIssue {
  id: string;
  target: LintTarget;
  severity: LintSeverity;
  category: 'SECURITY' | 'SIZE' | 'RELIABILITY';
  line: number;
  snippet: string;
  titleEn: string;
  titleVi: string;
  fixEn: string;
  fixVi: string;
  estSavedMb?: number;
}

export interface DockerLintReport {
  target: LintTarget;
  securityScore: number;
  sizeScore: number;
  overallScore: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
  stageCount: number;
  runLayerCount: number;
  estimatedSavedMb: number;
  issues: DockerLintIssue[];
}

export const SAMPLE_DOCKERFILE_RISKY = `FROM node:latest
WORKDIR /app
ENV DB_PASSWORD=supersecret_prod_password
ADD package.json .
RUN apt-get update
RUN apt-get install -y curl python3 build-essential
RUN curl -fsSL https://example.com/install.sh | sh
COPY . .
RUN chmod -R 777 /app
EXPOSE 22 3000
CMD ["node", "server.js"]`;

export const SAMPLE_DOCKERFILE_HARDENED = `FROM node:22.14-alpine3.21 AS builder
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

FROM gcr.io/distroless/nodejs22-debian12:nonroot
WORKDIR /app
COPY --from=builder --chown=nonroot:nonroot /src/dist ./dist
USER nonroot
HEALTHCHECK --interval=30s --timeout=3s CMD ["node", "-e", "process.exit(0)"]
EXPOSE 3000
CMD ["dist/server.js"]`;

export const SAMPLE_COMPOSE_RISKY = `services:
  api:
    image: myorg/api:latest
    privileged: true
    network_mode: host
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
    environment:
      - JWT_SECRET=hardcoded_secret_123
      - STRIPE_API_KEY=sk_live_demo_value
  postgres:
    image: postgres:17
    ports:
      - "0.0.0.0:5432:5432"
    environment:
      POSTGRES_PASSWORD: admin123`;

export const SAMPLE_COMPOSE_HARDENED = `services:
  api:
    image: ghcr.io/tvt987/api:5.0.0
    read_only: true
    security_opt:
      - no-new-privileges:true
    cap_drop:
      - ALL
    ports:
      - "127.0.0.1:8080:8080"
    deploy:
      resources:
        limits:
          cpus: "1.0"
          memory: 512M
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://127.0.0.1:8080/health"]
      interval: 15s
      retries: 3`;

const SECRET_KEY_RE = /[A-Z0-9_]*(PASSWORD|PASSWD|SECRET|API_KEY|PRIVATE_KEY|ACCESS_KEY|TOKEN)\s*[:=]\s*["']?([^\s$"']{4,})/i;
const SDK_IMAGE_RE = /(golang|node|dotnet\/sdk|maven|gradle|rust|python:\d.*(?!alpine|slim))/i;

function computeGrade(score: number): DockerLintReport['grade'] {
  if (score >= 95) return 'A+';
  if (score >= 85) return 'A';
  if (score >= 75) return 'B';
  if (score >= 60) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}

export function lintDockerfile(source: string): DockerLintReport {
  const lines = source.split(/\r?\n/);
  const issues: DockerLintIssue[] = [];

  let stageCount = 0;
  let runLayerCount = 0;
  let hasNonRootUser = false;
  let hasHealthcheck = false;
  let hasSdkBase = false;
  let firstFromLine = 1;

  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1;
    const trimmed = lines[i].trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const upper = trimmed.toUpperCase();

    if (upper.startsWith('FROM ')) {
      stageCount++;
      if (stageCount === 1) firstFromLine = lineNo;
      const imgToken = trimmed.slice(5).trim().split(/\s+/)[0] ?? '';
      if (SDK_IMAGE_RE.test(imgToken)) hasSdkBase = true;
      if (imgToken !== 'scratch' && (!imgToken.includes(':') || /:latest$/i.test(imgToken))) {
        issues.push({
          id: 'DK-001',
          target: 'dockerfile',
          severity: 'HIGH',
          category: 'RELIABILITY',
          line: lineNo,
          snippet: trimmed,
          titleEn: `Unpinned or :latest base image (${imgToken})`,
          titleVi: `Image nền không ghim phiên bản hoặc dùng :latest (${imgToken})`,
          fixEn: 'Pin an immutable version tag or SHA-256 digest (e.g. node:22.14-alpine3.21).',
          fixVi: 'Ghim chính xác phiên bản hoặc mã digest SHA-256 (VD: node:22.14-alpine3.21).',
        });
      }
    }

    if (upper.startsWith('USER ')) {
      const userVal = trimmed.slice(5).trim().toLowerCase();
      if (userVal !== 'root' && userVal !== '0' && userVal !== '0:0') {
        hasNonRootUser = true;
      }
    }

    if (upper.startsWith('HEALTHCHECK ')) {
      hasHealthcheck = true;
    }

    if ((upper.startsWith('ENV ') || upper.startsWith('ARG ')) && SECRET_KEY_RE.test(trimmed)) {
      issues.push({
        id: 'DK-003',
        target: 'dockerfile',
        severity: 'CRITICAL',
        category: 'SECURITY',
        line: lineNo,
        snippet: trimmed,
        titleEn: 'Hardcoded secret or credential baked into image layer',
        titleVi: 'Lộ mật khẩu / API secret trong tầng image (ENV/ARG)',
        fixEn: 'Pass secrets at runtime via orchestrator secrets or BuildKit --mount=type=secret.',
        fixVi: 'Truyền secret lúc runtime hoặc dùng BuildKit --mount=type=secret.',
      });
    }

    if (upper.startsWith('ADD ') && !/\.tar(\.gz|\.xz|\.bz2)?\b/i.test(trimmed)) {
      issues.push({
        id: 'DK-004',
        target: 'dockerfile',
        severity: 'MEDIUM',
        category: 'SECURITY',
        line: lineNo,
        snippet: trimmed,
        titleEn: 'Use COPY instead of ADD for local files',
        titleVi: 'Dùng COPY thay vì ADD khi chép tệp cục bộ',
        fixEn: 'COPY is explicit and avoids unexpected archive extraction or remote URL fetch.',
        fixVi: 'COPY tường minh hơn và tránh tự giải nén hoặc tải URL ngoài ý muốn.',
      });
    }

    if (upper.startsWith('RUN ')) {
      runLayerCount++;
      if (/apt-get\s+install/i.test(trimmed)) {
        if (!/--no-install-recommends/i.test(trimmed) || !/rm\s+-rf\s+\/var\/lib\/apt\/lists/i.test(trimmed)) {
          issues.push({
            id: 'DK-005',
            target: 'dockerfile',
            severity: 'MEDIUM',
            category: 'SIZE',
            line: lineNo,
            snippet: trimmed,
            titleEn: 'apt-get install without --no-install-recommends & cache cleanup',
            titleVi: 'apt-get install thiếu --no-install-recommends và dọn /var/lib/apt/lists',
            fixEn: 'Chain apt-get update && apt-get install -y --no-install-recommends ... && rm -rf /var/lib/apt/lists/*.',
            fixVi: 'Gộp 1 lệnh RUN kèm --no-install-recommends && rm -rf /var/lib/apt/lists/*.',
            estSavedMb: 145,
          });
        }
      }

      if (/(curl|wget)[^|]+\|\s*(ba)?sh\b/i.test(trimmed)) {
        issues.push({
          id: 'DK-006',
          target: 'dockerfile',
          severity: 'HIGH',
          category: 'SECURITY',
          line: lineNo,
          snippet: trimmed,
          titleEn: 'Unverified remote script piped directly to shell (curl | sh)',
          titleVi: 'Chạy thẳng script từ internet qua pipe shell (curl | sh)',
          fixEn: 'Download artifact, verify SHA-256 checksum, then execute.',
          fixVi: 'Tải file về, kiểm tra checksum SHA-256 rồi mới thực thi.',
        });
      }

      if (/\bsudo\b/.test(trimmed)) {
        issues.push({
          id: 'DK-008',
          target: 'dockerfile',
          severity: 'MEDIUM',
          category: 'SECURITY',
          line: lineNo,
          snippet: trimmed,
          titleEn: 'Avoid sudo inside container build steps',
          titleVi: 'Không dùng sudo trong Dockerfile',
          fixEn: 'Run privileged install steps before switching to non-root USER.',
          fixVi: 'Cài gói ở tầng build rồi chuyển sang USER không phải root.',
        });
      }

      if (/chmod\s+(-R\s+)?0?777\b/.test(trimmed)) {
        issues.push({
          id: 'DK-011',
          target: 'dockerfile',
          severity: 'HIGH',
          category: 'SECURITY',
          line: lineNo,
          snippet: trimmed,
          titleEn: 'Overly permissive chmod 777 detected',
          titleVi: 'Phân quyền nguy hiểm chmod 777 (mọi user đều ghi được)',
          fixEn: 'Apply least-privilege ownership via COPY --chown=app:app and chmod 750/640.',
          fixVi: 'Dùng COPY --chown=app:app và quyền tối thiểu 750/640.',
        });
      }
    }

    if (upper.startsWith('EXPOSE ') && /\b22\b/.test(trimmed)) {
      issues.push({
        id: 'DK-012',
        target: 'dockerfile',
        severity: 'MEDIUM',
        category: 'SECURITY',
        line: lineNo,
        snippet: trimmed,
        titleEn: 'Exposing SSH port 22 inside a container',
        titleVi: 'Mở cổng SSH 22 trong container',
        fixEn: 'Remove SSH daemon/port 22; use kubectl exec or docker exec for diagnostics.',
        fixVi: 'Không cài SSH trong container; dùng docker/kubectl exec khi cần debug.',
      });
    }
  }

  if (stageCount > 0 && !hasNonRootUser) {
    issues.push({
      id: 'DK-002',
      target: 'dockerfile',
      severity: 'HIGH',
      category: 'SECURITY',
      line: lines.length,
      snippet: 'Missing USER <non-root>',
      titleEn: 'Container runs as root by default (CIS Docker 4.1)',
      titleVi: 'Container chạy dưới quyền root mặc định (CIS Docker 4.1)',
      fixEn: 'Add a non-root USER (e.g. USER nonroot or USER 10001) before CMD/ENTRYPOINT.',
      fixVi: 'Thêm USER phi-root (VD: USER nonroot hoặc USER 10001) trước CMD.',
    });
  }

  if (stageCount === 1 && hasSdkBase) {
    issues.push({
      id: 'DK-009',
      target: 'dockerfile',
      severity: 'MEDIUM',
      category: 'SIZE',
      line: firstFromLine,
      snippet: 'Single-stage SDK build',
      titleEn: 'Full SDK/compiler image shipped in final single-stage container',
      titleVi: 'Đóng gói cả SDK/trình biên dịch vào image production (thiếu Multi-Stage)',
      fixEn: 'Use a multi-stage build (AS builder) and copy artifacts into alpine or distroless.',
      fixVi: 'Dùng Multi-Stage build (AS builder) và chép artifact sang alpine/distroless.',
      estSavedMb: 420,
    });
  }

  if (runLayerCount >= 3 && stageCount === 1) {
    issues.push({
      id: 'DK-010',
      target: 'dockerfile',
      severity: 'LOW',
      category: 'SIZE',
      line: 1,
      snippet: `${runLayerCount} separate RUN layers`,
      titleEn: `${runLayerCount} separate RUN instructions increase image layer bloat`,
      titleVi: `${runLayerCount} lệnh RUN tách rời làm phình số tầng layer`,
      fixEn: 'Combine related setup commands with && to minimize intermediate layers.',
      fixVi: 'Gộp các lệnh cài đặt liên quan bằng && để giảm tầng layer trung gian.',
      estSavedMb: 65,
    });
  }

  if (stageCount > 0 && !hasHealthcheck) {
    issues.push({
      id: 'DK-007',
      target: 'dockerfile',
      severity: 'LOW',
      category: 'RELIABILITY',
      line: lines.length,
      snippet: 'Missing HEALTHCHECK',
      titleEn: 'Missing HEALTHCHECK instruction (CIS Docker 4.6)',
      titleVi: 'Thiếu chỉ thị HEALTHCHECK kiểm tra sống còn',
      fixEn: 'Add HEALTHCHECK --interval=30s --timeout=3s CMD ... for orchestrator liveness.',
      fixVi: 'Thêm HEALTHCHECK --interval=30s để orchestrator tự phục hồi container treo.',
    });
  }

  return buildDockerReport('dockerfile', issues, stageCount, runLayerCount);
}

export function lintDockerCompose(source: string): DockerLintReport {
  const lines = source.split(/\r?\n/);
  const issues: DockerLintIssue[] = [];
  let hasLimits = false;
  let hasHardening = false;
  let serviceCount = 0;

  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1;
    const trimmed = lines[i].trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    if (/^image:\s*/i.test(trimmed)) {
      serviceCount++;
      const img = trimmed.replace(/^image:\s*/i, '').replace(/["']/g, '').trim();
      if (!img.includes(':') || /:latest$/i.test(img)) {
        issues.push({
          id: 'DC-008',
          target: 'compose',
          severity: 'MEDIUM',
          category: 'RELIABILITY',
          line: lineNo,
          snippet: trimmed,
          titleEn: `Unpinned :latest service image (${img})`,
          titleVi: `Service dùng tag :latest không cố định (${img})`,
          fixEn: 'Pin explicit semantic version tags or immutable digests.',
          fixVi: 'Ghim phiên bản SemVer rõ ràng hoặc SHA-256 digest.',
        });
      }
    }

    if (/^privileged:\s*true\b/i.test(trimmed)) {
      issues.push({
        id: 'DC-001',
        target: 'compose',
        severity: 'CRITICAL',
        category: 'SECURITY',
        line: lineNo,
        snippet: trimmed,
        titleEn: 'Container runs in privileged: true mode (full host root)',
        titleVi: 'Bật privileged: true — container có toàn quyền root máy chủ host',
        fixEn: 'Remove privileged: true and grant only specific Linux capabilities via cap_add.',
        fixVi: 'Tắt privileged: true và chỉ cấp từng capability tối thiểu qua cap_add.',
      });
    }

    if (/\/var\/run\/docker\.sock/.test(trimmed)) {
      issues.push({
        id: 'DC-002',
        target: 'compose',
        severity: 'CRITICAL',
        category: 'SECURITY',
        line: lineNo,
        snippet: trimmed,
        titleEn: 'Docker daemon socket (/var/run/docker.sock) mounted into container',
        titleVi: 'Mount /var/run/docker.sock — dễ bị leo thang chiếm quyền toàn host',
        fixEn: 'Avoid mounting docker.sock; use a restricted socket proxy if strictly required.',
        fixVi: 'Không mount trực tiếp docker.sock; dùng socket proxy phân quyền nếu bắt buộc.',
      });
    }

    if (/^(network_mode|pid|ipc):\s*["']?host["']?/i.test(trimmed)) {
      issues.push({
        id: 'DC-003',
        target: 'compose',
        severity: 'HIGH',
        category: 'SECURITY',
        line: lineNo,
        snippet: trimmed,
        titleEn: `Host namespace shared (${trimmed})`,
        titleVi: `Chia sẻ không gian tên máy chủ host (${trimmed})`,
        fixEn: 'Use isolated user-defined bridge networks instead of host namespace.',
        fixVi: 'Dùng mạng bridge cô lập thay vì chia sẻ namespace của host.',
      });
    }

    if (/(0\.0\.0\.0:)?(5432|3306|6379|27017|9200):\d+/.test(trimmed) && !/127\.0\.0\.1:/.test(trimmed)) {
      issues.push({
        id: 'DC-004',
        target: 'compose',
        severity: 'HIGH',
        category: 'SECURITY',
        line: lineNo,
        snippet: trimmed,
        titleEn: 'Database/cache port exposed on all interfaces (0.0.0.0)',
        titleVi: 'Mở cổng Database/Cache ra toàn mạng (0.0.0.0)',
        fixEn: 'Bind to 127.0.0.1:<port>:<port> or omit host port mapping and use internal Docker network.',
        fixVi: 'Giới hạn 127.0.0.1:<port>:<port> hoặc chỉ giao tiếp qua mạng nội bộ Docker.',
      });
    }

    if (SECRET_KEY_RE.test(trimmed) && !/\$\{/.test(trimmed)) {
      issues.push({
        id: 'DC-005',
        target: 'compose',
        severity: 'HIGH',
        category: 'SECURITY',
        line: lineNo,
        snippet: trimmed,
        titleEn: 'Plaintext secret hardcoded in compose environment',
        titleVi: 'Ghi cứng mật khẩu / API Key dạng văn bản rõ trong compose',
        fixEn: 'Use Docker secrets or ${ENV_VAR} interpolation loaded from a gitignored .env.',
        fixVi: 'Dùng Docker secrets hoặc biến môi trường ${ENV_VAR} từ file .env ngoài git.',
      });
    }

    if (/(limits:|mem_limit:|cpus:)/i.test(trimmed)) hasLimits = true;
    if (/(read_only:\s*true|no-new-privileges:true|cap_drop:)/i.test(trimmed)) hasHardening = true;
  }

  if (serviceCount > 0 && !hasHardening) {
    issues.push({
      id: 'DC-006',
      target: 'compose',
      severity: 'MEDIUM',
      category: 'SECURITY',
      line: lines.length,
      snippet: 'Missing read_only / no-new-privileges',
      titleEn: 'Missing read_only: true or security_opt: no-new-privileges:true',
      titleVi: 'Thiếu lớp phòng thủ read_only: true hoặc no-new-privileges:true',
      fixEn: 'Add read_only: true, cap_drop: [ALL], and security_opt: [no-new-privileges:true].',
      fixVi: 'Bổ sung read_only: true, cap_drop: [ALL] và security_opt: [no-new-privileges:true].',
    });
  }

  if (serviceCount > 0 && !hasLimits) {
    issues.push({
      id: 'DC-007',
      target: 'compose',
      severity: 'MEDIUM',
      category: 'RELIABILITY',
      line: lines.length,
      snippet: 'Missing deploy.resources.limits',
      titleEn: 'No CPU/memory resource limits configured (OOM risk)',
      titleVi: 'Chưa giới hạn CPU/RAM cho container (nguy cơ OOM sập host)',
      fixEn: 'Set deploy.resources.limits (cpus and memory) on every production service.',
      fixVi: 'Đặt deploy.resources.limits (cpus và memory) cho mọi service production.',
    });
  }

  return buildDockerReport('compose', issues, serviceCount, 0);
}

function buildDockerReport(
  target: LintTarget,
  issues: DockerLintIssue[],
  stageCount: number,
  runLayerCount: number,
): DockerLintReport {
  let secPenalty = 0;
  let sizePenalty = 0;
  let relPenalty = 0;
  let estimatedSavedMb = 0;

  for (const issue of issues) {
    const pts =
      issue.severity === 'CRITICAL' ? 28 : issue.severity === 'HIGH' ? 18 : issue.severity === 'MEDIUM' ? 10 : 5;
    if (issue.category === 'SECURITY') secPenalty += pts;
    else if (issue.category === 'SIZE') sizePenalty += pts;
    else relPenalty += pts;
    if (issue.estSavedMb) estimatedSavedMb += issue.estSavedMb;
  }

  const securityScore = Math.max(0, 100 - secPenalty);
  const sizeScore = Math.max(0, 100 - sizePenalty);
  const overallScore = Math.max(0, Math.round(100 - (secPenalty * 0.65 + sizePenalty * 0.2 + relPenalty * 0.35)));

  return {
    target,
    securityScore,
    sizeScore,
    overallScore,
    grade: computeGrade(overallScore),
    stageCount,
    runLayerCount,
    estimatedSavedMb,
    issues,
  };
}
