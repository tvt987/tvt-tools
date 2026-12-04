import { useEffect, useMemo, useState } from 'react';
import {
  OIDC_LAB_PRESETS,
  auditOidcDiscovery,
  buildAuthorizationUrl,
  buildTokenExchangeCurl,
  generatePkceBundle,
  generateRandomUrlToken,
  inspectJwks,
  simulatePkceAuthSequence,
  verifyPkceChallenge,
  type JwksAuditResult,
  type PkceBundle,
  type PkceFlowSimulationInput,
  type PkceVerifyResult,
} from '../engines/v7/jwtOauthPkceLabEngine';
import { t, type Lang } from '../i18n/toolsMeta';
import { IconRefresh } from '../components/Icons';
import { CopyButton, Panel, SegmentedTabs, StatTile, ToolHeader } from '../components/UiPrimitives';

type LabTab = 'pkce' | 'sequence' | 'oidc';

export function JwtOauthPkceLabTool({ lang }: { lang: Lang }) {
  const [tab, setTab] = useState<LabTab>('pkce');
  const [byteLen, setByteLen] = useState<number>(48);
  const [bundle, setBundle] = useState<PkceBundle | null>(null);
  const [stateToken, setStateToken] = useState<string>(() => generateRandomUrlToken(18));
  const [nonceToken, setNonceToken] = useState<string>(() => generateRandomUrlToken(18));

  const [authEndpoint, setAuthEndpoint] = useState('https://auth.tvtstudio.dev/oauth2/authorize');
  const [tokenEndpoint, setTokenEndpoint] = useState('https://auth.tvtstudio.dev/oauth2/token');
  const [clientId, setClientId] = useState('tvt-spa-2026');
  const [redirectUri, setRedirectUri] = useState('https://app.tvtstudio.dev/auth/callback');
  const [scope, setScope] = useState('openid profile email offline_access');

  // Verifier tab fields
  const [verifyVerifier, setVerifyVerifier] = useState('');
  const [verifyChallenge, setVerifyChallenge] = useState('');
  const [verifyResult, setVerifyResult] = useState<PkceVerifyResult | null>(null);

  // Interactive Sequence Simulator
  const [simInput, setSimInput] = useState<PkceFlowSimulationInput>({
    attackWrongVerifier: false,
    attackStateMismatch: false,
    attackNonceReplay: false,
    attackOpenRedirect: false,
  });

  // OIDC Discovery & JWKS
  const [discoveryJson, setDiscoveryJson] = useState<string>(OIDC_LAB_PRESETS[0].discoveryJson);
  const [jwksJson, setJwksJson] = useState<string>(OIDC_LAB_PRESETS[0].jwksJson);
  const [jwksReport, setJwksReport] = useState<JwksAuditResult | null>(null);

  const regeneratePkce = (len = byteLen) => {
    generatePkceBundle(len).then((res) => {
      setBundle(res);
      setVerifyVerifier(res.codeVerifier);
      setVerifyChallenge(res.codeChallenge);
    });
    setStateToken(generateRandomUrlToken(18));
    setNonceToken(generateRandomUrlToken(18));
  };

  useEffect(() => {
    let active = true;
    generatePkceBundle(byteLen).then((res) => {
      if (!active) return;
      setBundle(res);
      setVerifyVerifier(res.codeVerifier);
      setVerifyChallenge(res.codeChallenge);
    });
    return () => {
      active = false;
    };
  }, [byteLen]);

  useEffect(() => {
    if (!verifyVerifier.trim() && !verifyChallenge.trim()) {
      setVerifyResult(null);
      return;
    }
    let active = true;
    verifyPkceChallenge(verifyVerifier, verifyChallenge).then((r) => {
      if (active) setVerifyResult(r);
    });
    return () => {
      active = false;
    };
  }, [verifyVerifier, verifyChallenge]);

  useEffect(() => {
    let active = true;
    inspectJwks(jwksJson).then((r) => {
      if (active) setJwksReport(r);
    });
    return () => {
      active = false;
    };
  }, [jwksJson]);

  const discoveryAudit = useMemo(() => auditOidcDiscovery(discoveryJson), [discoveryJson]);
  const simResult = useMemo(() => simulatePkceAuthSequence(simInput), [simInput]);

  const authUrl = useMemo(
    () =>
      buildAuthorizationUrl({
        authorizationEndpoint: authEndpoint,
        tokenEndpoint,
        clientId,
        redirectUri,
        scope,
        state: stateToken,
        nonce: nonceToken,
        codeChallenge: bundle?.codeChallenge ?? '',
        codeVerifier: bundle?.codeVerifier ?? '',
      }),
    [authEndpoint, tokenEndpoint, clientId, redirectUri, scope, stateToken, nonceToken, bundle],
  );

  const tokenCurl = useMemo(
    () =>
      buildTokenExchangeCurl({
        authorizationEndpoint: authEndpoint,
        tokenEndpoint,
        clientId,
        redirectUri,
        scope,
        state: stateToken,
        nonce: nonceToken,
        codeChallenge: bundle?.codeChallenge ?? '',
        codeVerifier: bundle?.codeVerifier ?? '',
      }),
    [authEndpoint, tokenEndpoint, clientId, redirectUri, scope, stateToken, nonceToken, bundle],
  );

  return (
    <div className="space-y-5">
      <ToolHeader
        code="34"
        accent="cyan"
        title={t(lang, 'Phòng Lab OAuth 2.1 / OIDC PKCE (WebCrypto SHA-256 & JWKS)', 'OAuth 2.1 / OIDC PKCE Lab (WebCrypto SHA-256 & JWKS Inspector)')}
        subtitle={t(
          lang,
          'Sinh bộ code_verifier -> code_challenge chuẩn RFC 7636 S256 bằng WebCrypto SHA-256 thật, kiểm thử mô phỏng tấn công Authorization Code + PKCE và kiểm toán OIDC Discovery / JWKS Thumbprint RFC 7638.',
          'Real WebCrypto SHA-256 S256 PKCE code_verifier -> code_challenge generator, interactive Authorization Code + PKCE attack-defense simulator, and OIDC Discovery / RFC 7638 JWKS inspector.',
        )}
        actions={
          <button
            type="button"
            onClick={() => regeneratePkce(byteLen)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-600/40 bg-[var(--accent-cyan-soft)] text-accent-cyan px-3 py-1.5 text-xs font-semibold cursor-pointer"
          >
            <IconRefresh className="w-3.5 h-3.5" />
            {t(lang, 'Sinh Cặp PKCE Mới', 'New WebCrypto PKCE Pair')}
          </button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs<LabTab>
          value={tab}
          onChange={setTab}
          options={[
            { value: 'pkce', label: t(lang, '1. Sinh & Xác Thực S256 PKCE', '1. WebCrypto S256 PKCE') },
            { value: 'sequence', label: t(lang, '2. Mô Phỏng Chuỗi Tấn Công', '2. Sequence Verifier') },
            { value: 'oidc', label: t(lang, '3. Kiểm Toán OIDC & JWKS', '3. OIDC Discovery & JWKS') },
          ]}
        />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label="PKCE Method" value="S256" sub={`Entropy ${bundle?.entropyBits ?? 384} bits · RFC 7636`} tone="emerald" />
        <StatTile
          label={t(lang, 'Kiểm Chứng S256', 'S256 Verifier')}
          value={verifyResult?.valid ? 'MATCH' : 'MISMATCH'}
          sub={`${verifyVerifier.length} chars`}
          tone={verifyResult?.valid ? 'emerald' : 'rose'}
        />
        <StatTile
          label={t(lang, 'Chuỗi Bảo Mật OAuth 2.1', 'AuthZ Flow Guard')}
          value={simResult.overallOutcome === 'AUTHORIZED' ? 'AUTHORIZED' : 'BLOCKED'}
          sub={`${simResult.steps.length} stages traced`}
          tone={simResult.overallOutcome === 'AUTHORIZED' ? 'cyan' : 'amber'}
        />
        <StatTile
          label={t(lang, 'Điểm OIDC Discovery', 'OIDC Discovery Grade')}
          value={`${discoveryAudit.score}/100 (${discoveryAudit.grade})`}
          sub={`${jwksReport?.keys.length ?? 0} JWKS keys`}
          tone={discoveryAudit.score >= 85 && !jwksReport?.hasPrivateKeyLeak ? 'emerald' : 'rose'}
        />
      </div>

      {tab === 'pkce' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Panel title={t(lang, 'Sinh WebCrypto SHA-256 PKCE & Kiểm Chứng Độc Lập', 'WebCrypto SHA-256 PKCE Generator & Verifier')} className="lg:col-span-6">
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[var(--text-secondary)]">
                  {t(lang, 'Độ dài Entropy ngẫu nhiên (Bytes)', 'CSPRNG Verifier Entropy (Bytes)')}
                </label>
                <div className="flex items-center gap-2">
                  {[32, 48, 64, 96].map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setByteLen(b)}
                      className={`px-2 py-1 rounded font-mono-num text-[11px] border cursor-pointer ${
                        byteLen === b
                          ? 'border-cyan-500 bg-[var(--accent-cyan-soft)] text-accent-cyan font-bold'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]'
                      }`}
                    >
                      {b}B
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-mono-num text-[10px] uppercase text-[var(--text-muted)]">code_verifier (Keep Secret in Client)</label>
                  <CopyButton text={verifyVerifier} label="Copy" copiedLabel="OK" className="py-0.5 px-2 text-[10px]" />
                </div>
                <textarea
                  rows={2}
                  value={verifyVerifier}
                  onChange={(e) => setVerifyVerifier(e.target.value)}
                  className="input-pro w-full rounded-lg p-2.5 font-mono-num text-[11px]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-mono-num text-[10px] uppercase text-[var(--text-muted)]">code_challenge = Base64URL(SHA-256(verifier))</label>
                  <CopyButton text={verifyChallenge} label="Copy" copiedLabel="OK" className="py-0.5 px-2 text-[10px]" />
                </div>
                <input
                  type="text"
                  value={verifyChallenge}
                  onChange={(e) => setVerifyChallenge(e.target.value)}
                  className="input-pro w-full rounded-lg px-2.5 py-2 font-mono-num text-[11px]"
                />
              </div>

              {verifyResult && (
                <div
                  className={`p-3 rounded-lg border font-mono-num text-[11px] ${
                    verifyResult.valid
                      ? 'bg-[var(--accent-emerald-soft)] border-emerald-600/35 text-accent-emerald'
                      : 'bg-[var(--accent-rose-soft)] border-rose-500/35 text-accent-rose'
                  }`}
                >
                  <div className="font-bold">{lang === 'vi' ? verifyResult.reasonVi : verifyResult.reasonEn}</div>
                  {!verifyResult.valid && (
                    <div className="mt-1 text-[var(--text-secondary)] break-all">
                      Computed S256: {verifyResult.expectedChallenge}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 hairline-t">
                <div>
                  <label className="block text-[10px] uppercase text-[var(--text-muted)] mb-1">Client ID</label>
                  <input value={clientId} onChange={(e) => setClientId(e.target.value)} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num text-xs" />
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-[var(--text-muted)] mb-1">Scopes</label>
                  <input value={scope} onChange={(e) => setScope(e.target.value)} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num text-xs" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] uppercase text-[var(--text-muted)] mb-1">Authorization Endpoint</label>
                  <input value={authEndpoint} onChange={(e) => setAuthEndpoint(e.target.value)} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num text-xs" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] uppercase text-[var(--text-muted)] mb-1">Redirect URI (Exact Match)</label>
                  <input value={redirectUri} onChange={(e) => setRedirectUri(e.target.value)} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num text-xs" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] uppercase text-[var(--text-muted)] mb-1">Token Endpoint</label>
                  <input value={tokenEndpoint} onChange={(e) => setTokenEndpoint(e.target.value)} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num text-xs" />
                </div>
              </div>
            </div>
          </Panel>

          <div className="lg:col-span-6 space-y-4">
            <Panel
              title={t(lang, 'Bước 1: URL Ủy Quyền (/authorize)', 'Step 1: Authorization Request URL (/authorize)')}
              right={<CopyButton text={authUrl} label="Copy URL" copiedLabel="OK" className="py-1 px-2 text-[10px]" />}
            >
              <pre className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-mono-num text-[11px] break-all whitespace-pre-wrap leading-relaxed text-accent-cyan">
                {authUrl}
              </pre>
            </Panel>

            <Panel
              title={t(lang, 'Bước 2: Lệnh Đổi Token (POST /token + code_verifier)', 'Step 2: Token Exchange Request (POST /token + code_verifier)')}
              right={<CopyButton text={tokenCurl} label="Copy curl" copiedLabel="OK" className="py-1 px-2 text-[10px]" />}
            >
              <pre className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-mono-num text-[11px] overflow-x-auto whitespace-pre-wrap leading-relaxed">
                {tokenCurl}
              </pre>
            </Panel>
          </div>
        </div>
      )}

      {tab === 'sequence' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Panel title={t(lang, 'Bật/Tắt Kịch Bản Tấn Công Để Kiểm Thử Phòng Thủ', 'Toggle Attack Vectors to Verify OAuth 2.1 Defenses')} className="lg:col-span-4">
            <div className="space-y-2.5 text-xs">
              {(
                [
                  ['attackWrongVerifier', 'Trộm Auth Code (Sai code_verifier)', 'Intercepted Auth Code (Wrong Verifier)'],
                  ['attackStateMismatch', 'Tấn công Login CSRF (Sai state)', 'Login CSRF (State Mismatch)'],
                  ['attackOpenRedirect', 'Tấn công Open Redirect (Sai redirect_uri)', 'Open Redirect (Unregistered URI)'],
                  ['attackNonceReplay', 'Tấn công Replay ID Token (Sai nonce)', 'ID Token Replay (Nonce Mismatch)'],
                ] as const
              ).map(([key, vi, en]) => (
                <label
                  key={key}
                  className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors ${
                    simInput[key]
                      ? 'bg-[var(--accent-rose-soft)] border-rose-500/40'
                      : 'bg-[var(--bg-elevated)] border-[var(--border-hairline)]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={simInput[key]}
                    onChange={(e) => setSimInput((prev) => ({ ...prev, [key]: e.target.checked }))}
                    className="mt-0.5"
                  />
                  <div>
                    <div className="font-semibold text-[var(--text-primary)]">{lang === 'vi' ? vi : en}</div>
                    <div className="font-mono-num text-[10px] text-[var(--text-muted)] mt-0.5">
                      {simInput[key] ? 'ATTACK ACTIVE' : 'Normal Clean Flow'}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </Panel>

          <Panel title={t(lang, 'Dấu Vết Xác Thực Từng Bước (Authorization Code + PKCE)', 'Step-by-Step Authorization Code + PKCE Trace')} className="lg:col-span-8">
            <div className="space-y-2.5">
              {simResult.steps.map((s) => (
                <div
                  key={s.step}
                  className={`p-3 rounded-lg border text-xs ${
                    s.status === 'PASS'
                      ? 'bg-[var(--accent-emerald-soft)]/70 border-emerald-600/30'
                      : 'bg-[var(--accent-rose-soft)] border-rose-500/40'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono-num text-[10px] font-bold">
                    <span className="text-[var(--text-muted)]">
                      STEP 0{s.step} · {s.actor}
                    </span>
                    <span className={s.status === 'PASS' ? 'text-accent-emerald' : 'text-accent-rose'}>
                      {s.status} {s.rfcErrorCode ? `(${s.rfcErrorCode})` : ''}
                    </span>
                  </div>
                  <div className="font-semibold text-[var(--text-primary)] mt-1">
                    {lang === 'vi' ? s.titleVi : s.titleEn}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    {lang === 'vi' ? s.detailVi : s.detailEn}
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      )}

      {tab === 'oidc' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {OIDC_LAB_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setDiscoveryJson(p.discoveryJson);
                  setJwksJson(p.jwksJson);
                }}
                className="px-2.5 py-1.5 rounded-lg text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] cursor-pointer"
              >
                {lang === 'vi' ? p.labelVi : p.labelEn}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <Panel title="OIDC Discovery (/.well-known/openid-configuration)" className="lg:col-span-6">
              <textarea
                rows={10}
                value={discoveryJson}
                onChange={(e) => setDiscoveryJson(e.target.value)}
                spellCheck={false}
                className="input-pro w-full rounded-lg p-2.5 font-mono-num text-[11px]"
              />
              <div className="mt-3 space-y-2">
                {discoveryAudit.parseError && (
                  <div className="p-2 rounded bg-[var(--accent-rose-soft)] text-accent-rose font-mono-num text-xs">
                    {discoveryAudit.parseError}
                  </div>
                )}
                {discoveryAudit.findings.map((f) => (
                  <div
                    key={f.id}
                    className={`p-2.5 rounded-lg border text-xs ${
                      f.severity === 'PASS'
                        ? 'bg-[var(--accent-emerald-soft)] border-emerald-600/30'
                        : f.severity === 'CRITICAL'
                          ? 'bg-[var(--accent-rose-soft)] border-rose-500/35'
                          : 'bg-[var(--accent-amber-soft)] border-amber-500/35'
                    }`}
                  >
                    <div className="font-mono-num text-[10px] font-bold">{f.id} · {f.severity}</div>
                    <div className="font-semibold text-[var(--text-primary)]">{lang === 'vi' ? f.titleVi : f.titleEn}</div>
                    <div className="text-[11px] text-[var(--text-secondary)]">{lang === 'vi' ? f.detailVi : f.detailEn}</div>
                  </div>
                ))}
              </div>
            </Panel>

            <Panel title={t(lang, 'Kiểm Định Khóa Công Khai JWKS & Thumbprint RFC 7638', 'JWKS Inspector & RFC 7638 SHA-256 Thumbprints')} className="lg:col-span-6">
              <textarea
                rows={10}
                value={jwksJson}
                onChange={(e) => setJwksJson(e.target.value)}
                spellCheck={false}
                className="input-pro w-full rounded-lg p-2.5 font-mono-num text-[11px]"
              />
              <div className="mt-3 space-y-2">
                {jwksReport?.parseError && (
                  <div className="p-2 rounded bg-[var(--accent-rose-soft)] text-accent-rose font-mono-num text-xs">
                    {jwksReport.parseError}
                  </div>
                )}
                {jwksReport?.keys.map((k) => (
                  <div
                    key={`${k.kid}-${k.thumbprintSha256}`}
                    className={`p-3 rounded-lg border text-xs font-mono-num space-y-1 ${
                      k.leaksPrivateKey
                        ? 'bg-[var(--accent-rose-soft)] border-rose-500/40'
                        : k.weakKey
                          ? 'bg-[var(--accent-amber-soft)] border-amber-500/35'
                          : 'bg-[var(--bg-elevated)] border-[var(--border-hairline)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                      <span className="text-accent-cyan">kid: {k.kid}</span>
                      <span>{k.kty} · {k.alg} · {k.curveOrBits}</span>
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)] break-all">
                      RFC 7638 jkt: {k.thumbprintSha256}
                    </div>
                    <div className={`text-[11px] ${k.leaksPrivateKey ? 'text-accent-rose font-bold' : 'text-accent-emerald'}`}>
                      {k.notes}
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
