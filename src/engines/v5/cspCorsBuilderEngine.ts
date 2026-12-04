export interface CspConfig {
  defaultSrc: string;
  scriptSrc: string;
  styleSrc: string;
  imgSrc: string;
  fontSrc: string;
  connectSrc: string;
  objectSrc: string;
  frameAncestors: string;
  baseUri: string;
  formAction: string;
  upgradeInsecureRequests: boolean;
}

export interface CorsConfig {
  allowOrigin: string;
  allowCredentials: boolean;
  allowMethods: string;
  allowHeaders: string;
  maxAgeSeconds: number;
}

export interface SecurityHeadersConfig {
  hstsMaxAge: number;
  hstsIncludeSubDomains: boolean;
  hstsPreload: boolean;
  xContentTypeOptions: boolean;
  referrerPolicy: string;
  coopPolicy: string;
  corpPolicy: string;
  permissionsPolicy: string;
}

export interface SecurityAuditFinding {
  id: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'PASS';
  category: 'CSP' | 'CORS' | 'HEADERS';
  penalty: number;
  titleEn: string;
  titleVi: string;
  fixEn: string;
  fixVi: string;
}

export interface CspCorsGradeReport {
  score: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
  cspHeaderValue: string;
  headersMap: Record<string, string>;
  findings: SecurityAuditFinding[];
  nginxSnippet: string;
  cloudflareHeaders: string;
  metaTagSnippet: string;
  aspnetSnippet: string;
}

export interface SecurityHeaderPreset {
  id: string;
  labelVi: string;
  labelEn: string;
  csp: CspConfig;
  cors: CorsConfig;
  headers: SecurityHeadersConfig;
}

export const SECURITY_HEADER_PRESETS: readonly SecurityHeaderPreset[] = [
  {
    id: 'owasp-strict-spa',
    labelVi: 'OWASP Strict SPA (Điểm A+)',
    labelEn: 'OWASP Strict SPA (A+ Hardened)',
    csp: {
      defaultSrc: "'none'",
      scriptSrc: "'self'",
      styleSrc: "'self'",
      imgSrc: "'self' data: https:",
      fontSrc: "'self' https://fonts.gstatic.com",
      connectSrc: "'self' https://api.example.com",
      objectSrc: "'none'",
      frameAncestors: "'none'",
      baseUri: "'self'",
      formAction: "'self'",
      upgradeInsecureRequests: true,
    },
    cors: {
      allowOrigin: 'https://app.example.com',
      allowCredentials: true,
      allowMethods: 'GET, POST, PUT, DELETE, OPTIONS',
      allowHeaders: 'Authorization, Content-Type, X-Idempotency-Key',
      maxAgeSeconds: 600,
    },
    headers: {
      hstsMaxAge: 63072000,
      hstsIncludeSubDomains: true,
      hstsPreload: true,
      xContentTypeOptions: true,
      referrerPolicy: 'strict-origin-when-cross-origin',
      coopPolicy: 'same-origin',
      corpPolicy: 'same-origin',
      permissionsPolicy: 'camera=(), microphone=(), geolocation=(), payment=()',
    },
  },
  {
    id: 'leaky-startup-misconfig',
    labelVi: 'Startup cấu hình lỗi (Nguy cơ XSS/CORS)',
    labelEn: 'Leaky Startup Config (XSS + CORS Risk)',
    csp: {
      defaultSrc: '*',
      scriptSrc: "'self' 'unsafe-inline' 'unsafe-eval' https:",
      styleSrc: "'self' 'unsafe-inline'",
      imgSrc: '*',
      fontSrc: '*',
      connectSrc: '*',
      objectSrc: "'self'",
      frameAncestors: '',
      baseUri: '',
      formAction: '',
      upgradeInsecureRequests: false,
    },
    cors: {
      allowOrigin: '*',
      allowCredentials: true,
      allowMethods: 'GET, POST, PUT, DELETE, PATCH, OPTIONS',
      allowHeaders: '*',
      maxAgeSeconds: 86400,
    },
    headers: {
      hstsMaxAge: 0,
      hstsIncludeSubDomains: false,
      hstsPreload: false,
      xContentTypeOptions: false,
      referrerPolicy: 'unsafe-url',
      coopPolicy: 'unsafe-none',
      corpPolicy: 'cross-origin',
      permissionsPolicy: '',
    },
  },
  {
    id: 'public-api-gateway',
    labelVi: 'REST API Gateway (Zero-Script + Strict CORS)',
    labelEn: 'REST API Gateway (Zero-Script)',
    csp: {
      defaultSrc: "'none'",
      scriptSrc: "'none'",
      styleSrc: "'none'",
      imgSrc: "'none'",
      fontSrc: "'none'",
      connectSrc: "'self'",
      objectSrc: "'none'",
      frameAncestors: "'none'",
      baseUri: "'none'",
      formAction: "'none'",
      upgradeInsecureRequests: true,
    },
    cors: {
      allowOrigin: 'https://portal.tvtstudio.dev',
      allowCredentials: false,
      allowMethods: 'GET, POST, OPTIONS',
      allowHeaders: 'Authorization, Content-Type',
      maxAgeSeconds: 3600,
    },
    headers: {
      hstsMaxAge: 31536000,
      hstsIncludeSubDomains: true,
      hstsPreload: false,
      xContentTypeOptions: true,
      referrerPolicy: 'no-referrer',
      coopPolicy: 'same-origin',
      corpPolicy: 'same-site',
      permissionsPolicy: 'camera=(), microphone=(), geolocation=()',
    },
  },
];

export function buildCspString(csp: CspConfig): string {
  const parts: string[] = [];
  const push = (dir: string, val: string) => {
    const v = val.trim();
    if (v) parts.push(`${dir} ${v}`);
  };
  push('default-src', csp.defaultSrc);
  push('script-src', csp.scriptSrc);
  push('style-src', csp.styleSrc);
  push('img-src', csp.imgSrc);
  push('font-src', csp.fontSrc);
  push('connect-src', csp.connectSrc);
  push('object-src', csp.objectSrc);
  push('frame-ancestors', csp.frameAncestors);
  push('base-uri', csp.baseUri);
  push('form-action', csp.formAction);
  if (csp.upgradeInsecureRequests) parts.push('upgrade-insecure-requests');
  return parts.join('; ');
}

export function evaluateSecurityHeaders(
  csp: CspConfig,
  cors: CorsConfig,
  headers: SecurityHeadersConfig,
): CspCorsGradeReport {
  const findings: SecurityAuditFinding[] = [];
  let score = 100;

  const addFinding = (f: SecurityAuditFinding) => {
    findings.push(f);
    score = Math.max(0, score - f.penalty);
  };

  // CSP checks
  const scriptVal = csp.scriptSrc.toLowerCase();
  if (!scriptVal.trim()) {
    addFinding({
      id: 'CSP-001',
      severity: 'HIGH',
      category: 'CSP',
      penalty: 18,
      titleEn: 'Missing script-src directive',
      titleVi: 'Thiếu chỉ thị script-src',
      fixEn: "Set script-src 'self' or nonce/hash-based policy.",
      fixVi: "Đặt script-src 'self' hoặc dùng nonce/hash.",
    });
  } else {
    if (scriptVal.includes("'unsafe-eval'")) {
      addFinding({
        id: 'CSP-002',
        severity: 'CRITICAL',
        category: 'CSP',
        penalty: 22,
        titleEn: "script-src allows 'unsafe-eval'",
        titleVi: "script-src cho phép 'unsafe-eval'",
        fixEn: "Remove 'unsafe-eval' to prevent eval/Function XSS execution.",
        fixVi: "Xóa 'unsafe-eval' để chặn thực thi XSS qua eval/Function.",
      });
    }
    if (scriptVal.includes("'unsafe-inline'")) {
      addFinding({
        id: 'CSP-003',
        severity: 'HIGH',
        category: 'CSP',
        penalty: 16,
        titleEn: "script-src allows 'unsafe-inline'",
        titleVi: "script-src cho phép 'unsafe-inline'",
        fixEn: "Replace 'unsafe-inline' with strict external bundles or cryptographic nonces.",
        fixVi: "Thay 'unsafe-inline' bằng file JS riêng hoặc nonce mật mã.",
      });
    }
    if (/(^|\s)\*(\s|$)/.test(scriptVal) || /(^|\s)https:(\s|$)/.test(scriptVal)) {
      addFinding({
        id: 'CSP-004',
        severity: 'HIGH',
        category: 'CSP',
        penalty: 14,
        titleEn: 'Overly broad wildcard/scheme in script-src',
        titleVi: 'script-src dùng wildcard * hoặc https: quá rộng',
        fixEn: 'Restrict script-src to explicit trusted origins.',
        fixVi: 'Giới hạn script-src chỉ các nguồn gốc tin cậy cụ thể.',
      });
    }
  }

  if (csp.objectSrc.trim().toLowerCase() !== "'none'") {
    addFinding({
      id: 'CSP-005',
      severity: 'MEDIUM',
      category: 'CSP',
      penalty: 8,
      titleEn: "object-src is not set to 'none'",
      titleVi: "object-src chưa đặt về 'none'",
      fixEn: "Set object-src 'none' to disable legacy plugin/Flash vectors.",
      fixVi: "Đặt object-src 'none' để vô hiệu hóa lỗ hổng plugin cũ.",
    });
  }

  if (!csp.frameAncestors.trim()) {
    addFinding({
      id: 'CSP-006',
      severity: 'MEDIUM',
      category: 'CSP',
      penalty: 8,
      titleEn: 'Missing frame-ancestors clickjacking protection',
      titleVi: 'Thiếu frame-ancestors chống Clickjacking',
      fixEn: "Set frame-ancestors 'none' (or 'self') to prevent iframe embedding.",
      fixVi: "Đặt frame-ancestors 'none' (hoặc 'self') để chặn nhúng iframe.",
    });
  }

  if (!csp.baseUri.trim()) {
    addFinding({
      id: 'CSP-007',
      severity: 'LOW',
      category: 'CSP',
      penalty: 5,
      titleEn: 'Missing base-uri restriction',
      titleVi: 'Thiếu chỉ thị base-uri',
      fixEn: "Set base-uri 'self' or 'none' to block <base> tag hijacking.",
      fixVi: "Đặt base-uri 'self' hoặc 'none' chống tiêm thẻ <base>.",
    });
  }

  if (!csp.formAction.trim()) {
    addFinding({
      id: 'CSP-008',
      severity: 'LOW',
      category: 'CSP',
      penalty: 4,
      titleEn: 'Missing form-action directive',
      titleVi: 'Thiếu chỉ thị form-action',
      fixEn: "Set form-action 'self' to stop credential form exfiltration.",
      fixVi: "Đặt form-action 'self' chặn gửi form sang miền lạ.",
    });
  }

  // CORS checks
  const originTrim = cors.allowOrigin.trim();
  if (originTrim === '*' && cors.allowCredentials) {
    addFinding({
      id: 'CORS-001',
      severity: 'CRITICAL',
      category: 'CORS',
      penalty: 25,
      titleEn: 'Invalid & dangerous CORS wildcard (*) with Allow-Credentials: true',
      titleVi: 'Lỗi CORS nghiêm trọng: Allow-Origin: * đi kèm Allow-Credentials: true',
      fixEn: 'Use an explicit allowlisted origin when sending credentials/cookies.',
      fixVi: 'Chỉ định rõ miền cho phép thay vì * khi bật Allow-Credentials.',
    });
  } else if (originTrim === '*') {
    addFinding({
      id: 'CORS-002',
      severity: 'MEDIUM',
      category: 'CORS',
      penalty: 6,
      titleEn: 'Wildcard Access-Control-Allow-Origin: *',
      titleVi: 'CORS mở rộng toàn cầu Access-Control-Allow-Origin: *',
      fixEn: 'Only use * for intentionally public unauthenticated read-only APIs.',
      fixVi: 'Chỉ dùng * cho API công khai không xác thực.',
    });
  } else if (originTrim.startsWith('http://') && !originTrim.includes('localhost')) {
    addFinding({
      id: 'CORS-003',
      severity: 'HIGH',
      category: 'CORS',
      penalty: 12,
      titleEn: 'Insecure plaintext HTTP origin in CORS allowlist',
      titleVi: 'CORS cho phép nguồn HTTP không mã hóa',
      fixEn: 'Require https:// origins in production CORS rules.',
      fixVi: 'Bắt buộc dùng nguồn https:// trên môi trường Production.',
    });
  }

  // Security headers checks
  if (headers.hstsMaxAge < 31536000) {
    addFinding({
      id: 'HDR-001',
      severity: 'MEDIUM',
      category: 'HEADERS',
      penalty: 10,
      titleEn: 'Strict-Transport-Security max-age < 1 year (31536000s)',
      titleVi: 'HSTS max-age dưới 1 năm (31536000 giây)',
      fixEn: 'Set HSTS max-age=63072000; includeSubDomains; preload.',
      fixVi: 'Cấu hình HSTS max-age=63072000; includeSubDomains; preload.',
    });
  }

  if (!headers.xContentTypeOptions) {
    addFinding({
      id: 'HDR-002',
      severity: 'MEDIUM',
      category: 'HEADERS',
      penalty: 8,
      titleEn: 'Missing X-Content-Type-Options: nosniff',
      titleVi: 'Thiếu header X-Content-Type-Options: nosniff',
      fixEn: 'Enable nosniff to prevent MIME-type confusion XSS.',
      fixVi: 'Bật nosniff để chặn trình duyệt đoán sai kiểu MIME.',
    });
  }

  if (headers.referrerPolicy === 'unsafe-url' || !headers.referrerPolicy.trim()) {
    addFinding({
      id: 'HDR-003',
      severity: 'LOW',
      category: 'HEADERS',
      penalty: 5,
      titleEn: 'Weak or leaking Referrer-Policy',
      titleVi: 'Referrer-Policy yếu, có nguy cơ rò rỉ URL/token',
      fixEn: 'Use strict-origin-when-cross-origin or no-referrer.',
      fixVi: 'Dùng strict-origin-when-cross-origin hoặc no-referrer.',
    });
  }

  if (headers.coopPolicy === 'unsafe-none') {
    addFinding({
      id: 'HDR-004',
      severity: 'LOW',
      category: 'HEADERS',
      penalty: 4,
      titleEn: 'Cross-Origin-Opener-Policy set to unsafe-none',
      titleVi: 'Chưa cô lập cửa sổ qua Cross-Origin-Opener-Policy',
      fixEn: 'Use same-origin to mitigate Spectre/XS-Leaks cross-window attacks.',
      fixVi: 'Đặt same-origin để chống tấn công XS-Leaks liên cửa sổ.',
    });
  }

  if (!headers.permissionsPolicy.trim()) {
    addFinding({
      id: 'HDR-005',
      severity: 'LOW',
      category: 'HEADERS',
      penalty: 4,
      titleEn: 'Missing Permissions-Policy browser feature restrictions',
      titleVi: 'Thiếu Permissions-Policy khóa quyền camera/micro/vị trí',
      fixEn: 'Disable unused features: camera=(), microphone=(), geolocation=().',
      fixVi: 'Khóa các API không dùng: camera=(), microphone=(), geolocation=().',
    });
  }

  if (findings.length === 0) {
    findings.push({
      id: 'OWASP-PASS',
      severity: 'PASS',
      category: 'CSP',
      penalty: 0,
      titleEn: 'Zero OWASP CSP, CORS, or transport header flaws detected',
      titleVi: 'Đạt chuẩn OWASP nghiêm ngặt — 0 lỗ hổng CSP/CORS/Header',
      fixEn: 'Ready for production deployment across Nginx, Cloudflare, or ASP.NET Core.',
      fixVi: 'Sẵn sàng triển khai Production trên Nginx, Cloudflare hoặc ASP.NET Core.',
    });
  }

  const grade: CspCorsGradeReport['grade'] =
    score >= 95 ? 'A+' : score >= 85 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 40 ? 'D' : 'F';

  const cspHeaderValue = buildCspString(csp);
  const headersMap: Record<string, string> = {};
  if (cspHeaderValue) headersMap['Content-Security-Policy'] = cspHeaderValue;
  if (headers.hstsMaxAge > 0) {
    const hstsParts = [`max-age=${headers.hstsMaxAge}`];
    if (headers.hstsIncludeSubDomains) hstsParts.push('includeSubDomains');
    if (headers.hstsPreload) hstsParts.push('preload');
    headersMap['Strict-Transport-Security'] = hstsParts.join('; ');
  }
  if (headers.xContentTypeOptions) headersMap['X-Content-Type-Options'] = 'nosniff';
  if (headers.referrerPolicy) headersMap['Referrer-Policy'] = headers.referrerPolicy;
  if (headers.coopPolicy) headersMap['Cross-Origin-Opener-Policy'] = headers.coopPolicy;
  if (headers.corpPolicy) headersMap['Cross-Origin-Resource-Policy'] = headers.corpPolicy;
  if (headers.permissionsPolicy) headersMap['Permissions-Policy'] = headers.permissionsPolicy;
  if (originTrim) {
    headersMap['Access-Control-Allow-Origin'] = originTrim;
    if (cors.allowCredentials) headersMap['Access-Control-Allow-Credentials'] = 'true';
    if (cors.allowMethods.trim()) headersMap['Access-Control-Allow-Methods'] = cors.allowMethods.trim();
    if (cors.allowHeaders.trim()) headersMap['Access-Control-Allow-Headers'] = cors.allowHeaders.trim();
    if (cors.maxAgeSeconds > 0) headersMap['Access-Control-Max-Age'] = String(cors.maxAgeSeconds);
  }

  const nginxSnippet = Object.entries(headersMap)
    .map(([k, v]) => `add_header ${k} "${v}" always;`)
    .join('\n');

  const cloudflareHeaders = [
    '/*',
    ...Object.entries(headersMap).map(([k, v]) => `  ${k}: ${v}`),
  ].join('\n');

  // Meta CSP cannot enforce frame-ancestors
  const metaCsp = cspHeaderValue
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s && !s.startsWith('frame-ancestors'))
    .join('; ');
  const metaTagSnippet = `<meta http-equiv="Content-Security-Policy" content="${metaCsp}" />`;

  const aspnetSnippet = [
    'app.Use(async (ctx, next) => {',
    ...Object.entries(headersMap).map(
      ([k, v]) => `    ctx.Response.Headers["${k}"] = "${v.replace(/"/g, '\\"')}";`,
    ),
    '    await next();',
    '});',
  ].join('\n');

  return {
    score,
    grade,
    cspHeaderValue,
    headersMap,
    findings,
    nginxSnippet,
    cloudflareHeaders,
    metaTagSnippet,
    aspnetSnippet,
  };
}
