export interface PkceBundle {
  codeVerifier: string;
  codeChallenge: string;
  method: 'S256';
  verifierLength: number;
  entropyBits: number;
}

export interface PkceVerifyResult {
  valid: boolean;
  expectedChallenge: string;
  verifierCompliant: boolean;
  reasonVi: string;
  reasonEn: string;
}

export interface AuthRequestConfig {
  authorizationEndpoint: string;
  tokenEndpoint: string;
  clientId: string;
  redirectUri: string;
  scope: string;
  state: string;
  nonce: string;
  codeChallenge: string;
  codeVerifier: string;
}

export interface PkceFlowSimulationInput {
  attackWrongVerifier: boolean;
  attackStateMismatch: boolean;
  attackNonceReplay: boolean;
  attackOpenRedirect: boolean;
}

export interface PkceFlowStep {
  step: number;
  actor: string;
  titleVi: string;
  titleEn: string;
  status: 'PASS' | 'BLOCKED';
  detailVi: string;
  detailEn: string;
  rfcErrorCode?: string;
}

export interface PkceFlowSimulationResult {
  overallOutcome: 'AUTHORIZED' | 'BLOCKED_BY_SECURITY_GUARD';
  steps: PkceFlowStep[];
  blockedReason?: string;
}

export interface OidcDiscoveryFinding {
  id: string;
  severity: 'CRITICAL' | 'WARN' | 'PASS';
  titleVi: string;
  titleEn: string;
  detailVi: string;
  detailEn: string;
}

export interface OidcDiscoveryAudit {
  validJson: boolean;
  parseError?: string;
  issuer: string;
  supportsS256: boolean;
  allowsImplicit: boolean;
  score: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'F';
  findings: OidcDiscoveryFinding[];
}

export interface JwkKeyReport {
  kid: string;
  kty: string;
  use: string;
  alg: string;
  curveOrBits: string;
  thumbprintSha256: string;
  leaksPrivateKey: boolean;
  weakKey: boolean;
  notes: string;
}

export interface JwksAuditResult {
  validJson: boolean;
  parseError?: string;
  keys: JwkKeyReport[];
  hasPrivateKeyLeak: boolean;
  hasWeakKey: boolean;
}

export interface OidcLabPreset {
  id: string;
  labelVi: string;
  labelEn: string;
  discoveryJson: string;
  jwksJson: string;
}

export const OIDC_LAB_PRESETS: readonly OidcLabPreset[] = [
  {
    id: 'oauth21-hardened',
    labelVi: 'OAuth 2.1 Hardened (Keycloak / Auth0 2026)',
    labelEn: 'OAuth 2.1 Hardened (Keycloak / Auth0 2026)',
    discoveryJson: JSON.stringify(
      {
        issuer: 'https://auth.tvtstudio.dev/realms/enterprise',
        authorization_endpoint: 'https://auth.tvtstudio.dev/realms/enterprise/protocol/openid-connect/auth',
        token_endpoint: 'https://auth.tvtstudio.dev/realms/enterprise/protocol/openid-connect/token',
        jwks_uri: 'https://auth.tvtstudio.dev/realms/enterprise/protocol/openid-connect/certs',
        userinfo_endpoint: 'https://auth.tvtstudio.dev/realms/enterprise/protocol/openid-connect/userinfo',
        response_types_supported: ['code'],
        grant_types_supported: ['authorization_code', 'refresh_token', 'client_credentials'],
        code_challenge_methods_supported: ['S256'],
        id_token_signing_alg_values_supported: ['ES256', 'PS256', 'RS256'],
        token_endpoint_auth_methods_supported: ['none', 'private_key_jwt'],
        require_pushed_authorization_requests: true,
      },
      null,
      2,
    ),
    jwksJson: JSON.stringify(
      {
        keys: [
          {
            kty: 'EC',
            crv: 'P-256',
            use: 'sig',
            alg: 'ES256',
            kid: 'tvt-ec-2026-01',
            x: 'f83OJ3D2xF1Bg8vub9tLe1gHMzV76e8Tus9uPHvRVEU',
            y: 'x_FEzRu9m36HLN_tue659LNpXW6pCyStikYjKIWI5a0',
          },
          {
            kty: 'RSA',
            use: 'sig',
            alg: 'RS256',
            kid: 'tvt-rsa-2026-02',
            e: 'AQAB',
            n: '0vx7agoebGcQSuuPiLJXZptN9nndrQmbXEps2aiAFbWhM78LhWx4cbbfAAtVT86zwu1RK7aPFFxuhDR1L6tSoc_BJECPebWKRXjBZCiFV4n3oknjhMstn64tZ_2W-5JsGY4Hc5n9yBXArwl93lqt7_RN5w6Cf0h4QyQ5v-65YGjQR0_FDW2QvzqY368QQMicAtaSqzs8KJZgnYb9c7d0zgdAZHzu6qMQvRL5hajrn1n91CbOpbIS',
          },
        ],
      },
      null,
      2,
    ),
  },
  {
    id: 'legacy-implicit-leaky',
    labelVi: 'Cấu Hình Lỗi (Implicit Flow + Lộ Private JWK)',
    labelEn: 'Insecure Legacy (Implicit + Leaked Private JWK)',
    discoveryJson: JSON.stringify(
      {
        issuer: 'http://legacy-idp.internal.local',
        authorization_endpoint: 'http://legacy-idp.internal.local/oauth/authorize',
        token_endpoint: 'http://legacy-idp.internal.local/oauth/token',
        response_types_supported: ['code', 'token', 'id_token'],
        grant_types_supported: ['authorization_code', 'implicit', 'password'],
        code_challenge_methods_supported: ['plain'],
        id_token_signing_alg_values_supported: ['HS256', 'none'],
      },
      null,
      2,
    ),
    jwksJson: JSON.stringify(
      {
        keys: [
          {
            kty: 'EC',
            crv: 'P-256',
            use: 'sig',
            alg: 'ES256',
            kid: 'leaked-dev-key',
            x: 'f83OJ3D2xF1Bg8vub9tLe1gHMzV76e8Tus9uPHvRVEU',
            y: 'x_FEzRu9m36HLN_tue659LNpXW6pCyStikYjKIWI5a0',
            d: 'jpsQnnGQmL-YBIffH1136cspYG6-0iY7X1fCE9-E9LI',
          },
        ],
      },
      null,
      2,
    ),
  },
];

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function generateRandomUrlToken(byteLength = 32): string {
  const safeBytes = Math.max(16, Math.min(96, Math.round(byteLength)));
  const buf = new Uint8Array(safeBytes);
  globalThis.crypto.getRandomValues(buf);
  return bytesToBase64Url(buf);
}

export function isValidPkceVerifier(verifier: string): boolean {
  return verifier.length >= 43 && verifier.length <= 128 && /^[A-Za-z0-9\-._~]+$/.test(verifier);
}

export async function deriveCodeChallengeS256(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return bytesToBase64Url(new Uint8Array(digest));
}

export async function generatePkceBundle(byteLength = 48): Promise<PkceBundle> {
  const safeBytes = Math.max(32, Math.min(96, Math.round(byteLength)));
  const codeVerifier = generateRandomUrlToken(safeBytes);
  const codeChallenge = await deriveCodeChallengeS256(codeVerifier);
  return {
    codeVerifier,
    codeChallenge,
    method: 'S256',
    verifierLength: codeVerifier.length,
    entropyBits: safeBytes * 8,
  };
}

export async function verifyPkceChallenge(
  verifier: string,
  expectedChallenge: string,
): Promise<PkceVerifyResult> {
  const cleanVerifier = verifier.trim();
  const cleanChallenge = expectedChallenge.trim();
  const verifierCompliant = isValidPkceVerifier(cleanVerifier);
  const computed = await deriveCodeChallengeS256(cleanVerifier);
  const valid = verifierCompliant && computed === cleanChallenge;

  if (!verifierCompliant) {
    return {
      valid: false,
      expectedChallenge: computed,
      verifierCompliant: false,
      reasonVi: 'code_verifier vi phạm RFC 7636 (cần 43–128 ký tự [A-Za-z0-9-._~]).',
      reasonEn: 'code_verifier violates RFC 7636 (must be 43-128 URL-safe unreserved chars).',
    };
  }
  if (!valid) {
    return {
      valid: false,
      expectedChallenge: computed,
      verifierCompliant: true,
      reasonVi: 'SHA-256(code_verifier) KHÔNG khớp code_challenge — Auth Server từ chối (invalid_grant).',
      reasonEn: 'SHA-256(code_verifier) does NOT match code_challenge — Auth Server returns invalid_grant.',
    };
  }
  return {
    valid: true,
    expectedChallenge: computed,
    verifierCompliant: true,
    reasonVi: 'HỢP LỆ (RFC 7636 S256) — Khớp chính xác SHA-256 Base64URL.',
    reasonEn: 'VERIFIED (RFC 7636 S256) — Exact Base64URL(SHA-256(code_verifier)) match.',
  };
}

export function buildAuthorizationUrl(cfg: AuthRequestConfig): string {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: cfg.clientId.trim() || 'tvt-spa-client',
    redirect_uri: cfg.redirectUri.trim() || 'https://app.tvtstudio.dev/callback',
    scope: cfg.scope.trim() || 'openid profile email',
    state: cfg.state.trim() || 'state_demo',
    nonce: cfg.nonce.trim() || 'nonce_demo',
    code_challenge: cfg.codeChallenge.trim(),
    code_challenge_method: 'S256',
  });
  const base = cfg.authorizationEndpoint.trim() || 'https://auth.tvtstudio.dev/authorize';
  return `${base}?${params.toString()}`;
}

export function buildTokenExchangeCurl(cfg: AuthRequestConfig, authCode = 'ac_2026_demo_7f9a2c'): string {
  const endpoint = cfg.tokenEndpoint.trim() || 'https://auth.tvtstudio.dev/token';
  return [
    `curl -X POST "${endpoint}" \\`,
    `  -H "Content-Type: application/x-www-form-urlencoded" \\`,
    `  --data-urlencode "grant_type=authorization_code" \\`,
    `  --data-urlencode "client_id=${cfg.clientId.trim() || 'tvt-spa-client'}" \\`,
    `  --data-urlencode "code=${authCode}" \\`,
    `  --data-urlencode "redirect_uri=${cfg.redirectUri.trim() || 'https://app.tvtstudio.dev/callback'}" \\`,
    `  --data-urlencode "code_verifier=${cfg.codeVerifier.trim()}"`,
  ].join('\n');
}

export function simulatePkceAuthSequence(input: PkceFlowSimulationInput): PkceFlowSimulationResult {
  const steps: PkceFlowStep[] = [];

  steps.push({
    step: 1,
    actor: 'Browser SPA (Public Client)',
    titleVi: 'Sinh ngẫu nhiên code_verifier (CSPRNG) và tính S256 code_challenge',
    titleEn: 'Generate CSPRNG code_verifier & compute S256 code_challenge',
    status: 'PASS',
    detailVi: 'code_verifier chỉ lưu trong bộ nhớ phiên SPA; không bao giờ truyền qua URL.',
    detailEn: 'code_verifier stays in browser memory; only SHA-256 code_challenge leaves the client.',
  });

  if (input.attackOpenRedirect) {
    steps.push({
      step: 2,
      actor: 'OAuth 2.1 Auth Server (/authorize)',
      titleVi: 'Kiểm tra khớp tuyệt đối redirect_uri',
      titleEn: 'Exact redirect_uri match check',
      status: 'BLOCKED',
      rfcErrorCode: 'invalid_request',
      detailVi: 'CHẶN OPEN REDIRECT: redirect_uri của kẻ tấn công không khớp danh sách đăng ký tuyệt đối.',
      detailEn: 'OPEN REDIRECT BLOCKED: OAuth 2.1 requires exact redirect_uri string equality (no wildcards).',
    });
    return { overallOutcome: 'BLOCKED_BY_SECURITY_GUARD', steps, blockedReason: 'invalid_request (redirect_uri mismatch)' };
  }

  steps.push({
    step: 2,
    actor: 'OAuth 2.1 Auth Server (/authorize)',
    titleVi: 'Xác thực redirect_uri và lưu code_challenge gắn với auth_code',
    titleEn: 'Validate exact redirect_uri & bind code_challenge to auth_code',
    status: 'PASS',
    detailVi: 'Người dùng đồng ý đăng nhập; máy chủ phát authorization_code dùng một lần.',
    detailEn: 'User consents; server mints single-use short-lived authorization_code bound to S256 challenge.',
  });

  if (input.attackStateMismatch) {
    steps.push({
      step: 3,
      actor: 'Browser SPA (/callback)',
      titleVi: 'Đối chiếu tham số CSRF state trả về từ callback',
      titleEn: 'Verify CSRF state parameter on callback',
      status: 'BLOCKED',
      rfcErrorCode: 'access_denied (CSRF)',
      detailVi: 'CHẶN LOGIN CSRF: state trên callback khác với sessionStorage của trình duyệt.',
      detailEn: 'CSRF ATTACK BLOCKED: Returned state token does not match client session state.',
    });
    return { overallOutcome: 'BLOCKED_BY_SECURITY_GUARD', steps, blockedReason: 'CSRF state mismatch' };
  }

  steps.push({
    step: 3,
    actor: 'Browser SPA (/callback)',
    titleVi: 'Xác nhận state khớp & gửi POST /token kèm code_verifier gốc',
    titleEn: 'Verify state match & POST /token with original code_verifier',
    status: 'PASS',
    detailVi: 'Client trao đổi authorization_code cùng bằng chứng sở hữu code_verifier.',
    detailEn: 'Client exchanges authorization_code together with proof-of-possession code_verifier.',
  });

  if (input.attackWrongVerifier) {
    steps.push({
      step: 4,
      actor: 'OAuth 2.1 Token Endpoint (/token)',
      titleVi: 'Kiểm chứng SHA-256(code_verifier) == code_challenge',
      titleEn: 'Verify SHA-256(code_verifier) == stored code_challenge',
      status: 'BLOCKED',
      rfcErrorCode: 'invalid_grant',
      detailVi: 'CHẶN TRỘM AUTH CODE: Kẻ tấn công chặn được code nhưng thiếu code_verifier hợp lệ.',
      detailEn: 'INTERCEPTED CODE NEUTRALIZED: Attacker lacks original code_verifier; server rejects with invalid_grant.',
    });
    return { overallOutcome: 'BLOCKED_BY_SECURITY_GUARD', steps, blockedReason: 'invalid_grant (PKCE S256 verification failed)' };
  }

  steps.push({
    step: 4,
    actor: 'OAuth 2.1 Token Endpoint (/token)',
    titleVi: 'Xác thực PKCE S256 thành công & ký Access Token + ID Token',
    titleEn: 'PKCE S256 verified & signed Access Token + ID Token issued',
    status: 'PASS',
    detailVi: 'Hash SHA-256 khớp tuyệt đối; phát hành JWT ký ES256/RS256 có gắn nonce.',
    detailEn: 'Exact S256 match confirmed; ES256/RS256 tokens minted with embedded OIDC nonce.',
  });

  if (input.attackNonceReplay) {
    steps.push({
      step: 5,
      actor: 'Browser SPA (OIDC ID Token Validator)',
      titleVi: 'Kiểm chứng chữ ký JWKS và claim nonce trong ID Token',
      titleEn: 'Validate JWKS signature & OIDC nonce claim',
      status: 'BLOCKED',
      rfcErrorCode: 'invalid_id_token (nonce_mismatch)',
      detailVi: 'CHẶN REPLAY ID TOKEN: claim nonce không trùng khớp phiên đăng nhập hiện tại.',
      detailEn: 'REPLAY BLOCKED: ID token nonce claim does not match the client-generated nonce.',
    });
    return { overallOutcome: 'BLOCKED_BY_SECURITY_GUARD', steps, blockedReason: 'OIDC nonce replay rejected' };
  }

  steps.push({
    step: 5,
    actor: 'Browser SPA & Resource API',
    titleVi: 'Xác thực chữ ký JWT qua JWKS, kiểm tra iss/aud/exp/nonce -> Cấp quyền',
    titleEn: 'Verify JWT via JWKS, assert iss/aud/exp/nonce -> Authorized',
    status: 'PASS',
    detailVi: 'Phiên OAuth 2.1 + OIDC hoàn tất an toàn không cần client_secret phía trình duyệt.',
    detailEn: 'Full OAuth 2.1 + OIDC handshake succeeded securely without exposing any client_secret.',
  });

  return { overallOutcome: 'AUTHORIZED', steps };
}

export function auditOidcDiscovery(rawJson: string): OidcDiscoveryAudit {
  let doc: unknown;
  try {
    doc = JSON.parse(rawJson);
  } catch (err) {
    return {
      validJson: false,
      parseError: err instanceof Error ? err.message : 'Invalid JSON',
      issuer: '',
      supportsS256: false,
      allowsImplicit: false,
      score: 0,
      grade: 'F',
      findings: [],
    };
  }
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
    return {
      validJson: false,
      parseError: 'Discovery metadata must be a JSON object.',
      issuer: '',
      supportsS256: false,
      allowsImplicit: false,
      score: 0,
      grade: 'F',
      findings: [],
    };
  }

  const obj = doc as Record<string, unknown>;
  const issuer = typeof obj.issuer === 'string' ? obj.issuer : '';
  const authEp = typeof obj.authorization_endpoint === 'string' ? obj.authorization_endpoint : '';
  const tokenEp = typeof obj.token_endpoint === 'string' ? obj.token_endpoint : '';
  const jwksUri = typeof obj.jwks_uri === 'string' ? obj.jwks_uri : '';
  const challengeMethods = Array.isArray(obj.code_challenge_methods_supported)
    ? obj.code_challenge_methods_supported.map(String)
    : [];
  const responseTypes = Array.isArray(obj.response_types_supported)
    ? obj.response_types_supported.map(String)
    : [];
  const grantTypes = Array.isArray(obj.grant_types_supported)
    ? obj.grant_types_supported.map(String)
    : [];
  const signingAlgs = Array.isArray(obj.id_token_signing_alg_values_supported)
    ? obj.id_token_signing_alg_values_supported.map(String)
    : [];

  const findings: OidcDiscoveryFinding[] = [];
  let score = 100;

  const supportsS256 = challengeMethods.includes('S256');
  if (!supportsS256) {
    score -= 30;
    findings.push({
      id: 'OIDC-PKCE-S256',
      severity: 'CRITICAL',
      titleVi: 'Thiếu hỗ trợ PKCE S256 (bắt buộc trong OAuth 2.1)',
      titleEn: 'Missing PKCE S256 support (mandatory in OAuth 2.1)',
      detailVi: `code_challenge_methods_supported hiện tại: [${challengeMethods.join(', ') || 'none'}].`,
      detailEn: `Found [${challengeMethods.join(', ') || 'none'}]. OAuth 2.1 mandates S256.`,
    });
  } else {
    findings.push({
      id: 'OIDC-PKCE-S256',
      severity: 'PASS',
      titleVi: 'Hỗ trợ PKCE S256 đạt chuẩn OAuth 2.1',
      titleEn: 'PKCE S256 enabled per OAuth 2.1',
      detailVi: 'Bảo vệ luồng Authorization Code cho SPA và ứng dụng di động.',
      detailEn: 'Protects Authorization Code exchange for public and confidential clients.',
    });
  }

  const allowsImplicit =
    grantTypes.includes('implicit') ||
    responseTypes.some((rt) => rt.split(/\s+/).includes('token') || rt === 'id_token');
  if (allowsImplicit) {
    score -= 25;
    findings.push({
      id: 'OIDC-IMPLICIT',
      severity: 'CRITICAL',
      titleVi: 'Còn mở Implicit Flow (đã bị khai tử trong OAuth 2.1)',
      titleEn: 'Deprecated Implicit Flow enabled (removed in OAuth 2.1)',
      detailVi: 'Loại bỏ response_type token/id_token và grant_type implicit để tránh lộ token trên URL fragment.',
      detailEn: 'Disable implicit grant and token response types to prevent fragment token leakage.',
    });
  }

  if (grantTypes.includes('password')) {
    score -= 15;
    findings.push({
      id: 'OIDC-ROPC',
      severity: 'WARN',
      titleVi: 'Vẫn bật Resource Owner Password Credentials (password)',
      titleEn: 'Legacy ROPC (password) grant enabled',
      detailVi: 'OAuth 2.1 loại bỏ grant password; hãy chuyển sang Authorization Code + PKCE.',
      detailEn: 'OAuth 2.1 removes the password grant; migrate clients to Authorization Code + PKCE.',
    });
  }

  const urls = [issuer, authEp, tokenEp, jwksUri].filter(Boolean);
  if (!issuer || urls.some((u) => !u.startsWith('https://'))) {
    score -= 20;
    findings.push({
      id: 'OIDC-HTTPS',
      severity: 'CRITICAL',
      titleVi: 'Issuer hoặc Endpoint không dùng HTTPS',
      titleEn: 'Non-HTTPS Issuer or OAuth endpoint detected',
      detailVi: 'Mọi đường dẫn issuer, authorize, token và jwks_uri bắt buộc phải dùng HTTPS.',
      detailEn: 'OIDC Discovery requires HTTPS across issuer, authorize, token, and jwks_uri.',
    });
  }

  if (!jwksUri) {
    score -= 15;
    findings.push({
      id: 'OIDC-JWKS',
      severity: 'WARN',
      titleVi: 'Thiếu trường jwks_uri cho xoay vòng khóa công khai',
      titleEn: 'Missing jwks_uri for automated public key rotation',
      detailVi: 'Cần khai báo jwks_uri để Resource API xác thực chữ ký JWT không cần restart.',
      detailEn: 'Publish jwks_uri so Resource APIs can verify JWT signatures and rotate keys cleanly.',
    });
  }

  if (signingAlgs.includes('none')) {
    score -= 25;
    findings.push({
      id: 'OIDC-ALG-NONE',
      severity: 'CRITICAL',
      titleVi: 'Cho phép thuật toán ký "none" cực kỳ nguy hiểm',
      titleEn: 'Dangerous "none" JWT signing algorithm advertised',
      detailVi: 'Xóa ngay alg "none" khỏi id_token_signing_alg_values_supported.',
      detailEn: 'Remove "none" immediately and restrict signing to ES256 / PS256 / RS256.',
    });
  } else if (signingAlgs.includes('HS256') && !signingAlgs.some((a) => ['ES256', 'RS256', 'PS256', 'EdDSA'].includes(a))) {
    score -= 10;
    findings.push({
      id: 'OIDC-ASYM',
      severity: 'WARN',
      titleVi: 'Chỉ dùng khóa đối xứng HS256 thay vì khóa bất đối xứng',
      titleEn: 'Symmetric HS256 only without asymmetric ES256/RS256',
      detailVi: 'Nên ưu tiên ES256 hoặc RS256 để xác thực phân tán qua JWKS.',
      detailEn: 'Prefer asymmetric ES256 or RS256 so downstream services verify via public JWKS.',
    });
  }

  const finalScore = Math.max(0, Math.min(100, score));
  const grade: OidcDiscoveryAudit['grade'] =
    finalScore >= 95 ? 'A+' : finalScore >= 85 ? 'A' : finalScore >= 70 ? 'B' : finalScore >= 50 ? 'C' : 'F';

  return {
    validJson: true,
    issuer,
    supportsS256,
    allowsImplicit,
    score: finalScore,
    grade,
    findings,
  };
}

async function computeRfc7638Thumbprint(jwk: Record<string, unknown>): Promise<string> {
  const kty = String(jwk.kty ?? '');
  let canonical: Record<string, string> | null = null;
  if (kty === 'RSA' && typeof jwk.e === 'string' && typeof jwk.n === 'string') {
    canonical = { e: jwk.e, kty: 'RSA', n: jwk.n };
  } else if (kty === 'EC' && typeof jwk.crv === 'string' && typeof jwk.x === 'string' && typeof jwk.y === 'string') {
    canonical = { crv: jwk.crv, kty: 'EC', x: jwk.x, y: jwk.y };
  } else if (kty === 'OKP' && typeof jwk.crv === 'string' && typeof jwk.x === 'string') {
    canonical = { crv: jwk.crv, kty: 'OKP', x: jwk.x };
  }
  if (!canonical) return 'N/A';
  const encoded = new TextEncoder().encode(JSON.stringify(canonical));
  const hash = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  return bytesToBase64Url(new Uint8Array(hash));
}

export async function inspectJwks(rawJson: string): Promise<JwksAuditResult> {
  let doc: unknown;
  try {
    doc = JSON.parse(rawJson);
  } catch (err) {
    return {
      validJson: false,
      parseError: err instanceof Error ? err.message : 'Invalid JWKS JSON',
      keys: [],
      hasPrivateKeyLeak: false,
      hasWeakKey: false,
    };
  }
  if (!doc || typeof doc !== 'object' || !Array.isArray((doc as Record<string, unknown>).keys)) {
    return {
      validJson: false,
      parseError: 'JWKS must contain a "keys" array.',
      keys: [],
      hasPrivateKeyLeak: false,
      hasWeakKey: false,
    };
  }

  const rawKeys = (doc as { keys: unknown[] }).keys;
  const keys: JwkKeyReport[] = [];

  for (const item of rawKeys) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const jwk = item as Record<string, unknown>;
    const kty = String(jwk.kty ?? 'UNKNOWN');
    const kid = String(jwk.kid ?? '(no kid)');
    const use = String(jwk.use ?? 'sig');
    const alg = String(jwk.alg ?? '(unspecified)');

    const leaksPrivateKey = Boolean(jwk.d || jwk.p || jwk.q || jwk.dp || jwk.dq || jwk.qi || jwk.k);
    let curveOrBits = '-';
    let weakKey = false;

    if (kty === 'EC' || kty === 'OKP') {
      curveOrBits = String(jwk.crv ?? 'unknown');
    } else if (kty === 'RSA' && typeof jwk.n === 'string') {
      const approxBytes = Math.floor((jwk.n.length * 3) / 4);
      const approxBits = Math.round((approxBytes * 8) / 256) * 256 || approxBytes * 8;
      curveOrBits = `${approxBits}-bit RSA`;
      if (approxBits < 2048) weakKey = true;
    }

    const thumbprintSha256 = await computeRfc7638Thumbprint(jwk);
    const notes = leaksPrivateKey
      ? 'CRITICAL: Private key component (d/p/q/k) exposed in public JWKS!'
      : weakKey
        ? 'WARN: RSA key size below 2048 bits.'
        : 'Public key clean for JWT signature verification.';

    keys.push({
      kid,
      kty,
      use,
      alg,
      curveOrBits,
      thumbprintSha256,
      leaksPrivateKey,
      weakKey,
      notes,
    });
  }

  return {
    validJson: true,
    keys,
    hasPrivateKeyLeak: keys.some((k) => k.leaksPrivateKey),
    hasWeakKey: keys.some((k) => k.weakKey),
  };
}
