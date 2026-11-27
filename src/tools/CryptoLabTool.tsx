import { useEffect, useMemo, useState } from 'react';
import {
  analyzePasswordEntropy,
  base64Decode,
  base64Encode,
  base64UrlDecode,
  base64UrlEncode,
  computeHash,
  computeHmacSha256Hex,
  decodeJwt,
  generateUuidV4,
  generateUuidV7,
  signJwtHs256,
  verifyJwtHs256,
} from '../engines/cryptoLab';
import { t, type Lang } from '../i18n/toolsMeta';
import { IconCheck, IconRefresh, IconShield } from '../components/Icons';
import {
  CopyButton,
  Panel,
  SegmentedTabs,
  StatTile,
  ToolHeader,
} from '../components/UiPrimitives';

type CryptoTab = 'jwt' | 'hash' | 'uuid' | 'entropy';

const DEFAULT_JWT_PAYLOAD = JSON.stringify(
  {
    sub: 'tvt-architect-01',
    name: 'Truong Van Tinh',
    role: 'principal_engineer',
    iat: 1795651200,
    exp: 1890345600,
  },
  null,
  2,
);

function generateStrongPassword(length = 20): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*-_=+';
  const buf = new Uint32Array(length);
  globalThis.crypto.getRandomValues(buf);
  return Array.from(buf, (n) => chars[n % chars.length]).join('');
}

export function CryptoLabTool({ lang }: { lang: Lang }) {
  const [tab, setTab] = useState<CryptoTab>('jwt');

  // JWT state
  const [jwtPayloadText, setJwtPayloadText] = useState(DEFAULT_JWT_PAYLOAD);
  const [jwtPassphrase, setJwtPassphrase] = useState('local-sandbox-demo-signing-key');
  const [jwtToken, setJwtToken] = useState('');
  const [jwtVerified, setJwtVerified] = useState<boolean | null>(null);
  const [jwtSignError, setJwtSignError] = useState<string | null>(null);

  // Hash state
  const [hashInput, setHashInput] = useState('TVT Studio High-Concurrency .NET 8 + Redis Architecture');
  const [hmacKey, setHmacKey] = useState('webhook-sandbox-passphrase');
  const [sha256, setSha256] = useState('');
  const [sha512, setSha512] = useState('');
  const [hmac256, setHmac256] = useState('');

  // UUID & Base64 state
  const [uuidsV7, setUuidsV7] = useState<string[]>(() =>
    Array.from({ length: 5 }, (_, i) => generateUuidV7(Date.now() + i * 5)),
  );
  const [uuidsV4, setUuidsV4] = useState<string[]>(() =>
    Array.from({ length: 5 }, () => generateUuidV4()),
  );
  const [b64Plain, setB64Plain] = useState('Truong Van Tinh — TVT Pro Tools 2026');
  const [b64UrlSafe, setB64UrlSafe] = useState(true);

  // Password entropy state
  const [passwordInput, setPasswordInput] = useState('Tr0ng@Arch!2026#Redis9');

  // Sign JWT on payload / passphrase edit
  const handleSignJwt = async (payloadRaw: string, keyRaw: string) => {
    try {
      const parsed = JSON.parse(payloadRaw) as Record<string, unknown>;
      const signed = await signJwtHs256({ alg: 'HS256', typ: 'JWT' }, parsed, keyRaw);
      setJwtToken(signed);
      setJwtSignError(null);
    } catch (err) {
      setJwtSignError(err instanceof Error ? err.message : 'Invalid JSON payload');
    }
  };

  useEffect(() => {
    void handleSignJwt(jwtPayloadText, jwtPassphrase);
  }, [jwtPayloadText, jwtPassphrase]);

  useEffect(() => {
    let active = true;
    if (!jwtToken.trim()) {
      setJwtVerified(null);
      return;
    }
    verifyJwtHs256(jwtToken, jwtPassphrase)
      .then((ok) => {
        if (active) setJwtVerified(ok);
      })
      .catch(() => {
        if (active) setJwtVerified(false);
      });
    return () => {
      active = false;
    };
  }, [jwtToken, jwtPassphrase]);

  const decodedJwt = useMemo(() => decodeJwt(jwtToken), [jwtToken]);

  useEffect(() => {
    let active = true;
    Promise.all([
      computeHash('SHA-256', hashInput),
      computeHash('SHA-512', hashInput),
      computeHmacSha256Hex(hashInput, hmacKey),
    ])
      .then(([h256, h512, hm]) => {
        if (!active) return;
        setSha256(h256);
        setSha512(h512);
        setHmac256(hm);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [hashInput, hmacKey]);

  const b64Encoded = useMemo(() => {
    try {
      return b64UrlSafe ? base64UrlEncode(b64Plain) : base64Encode(b64Plain);
    } catch {
      return '';
    }
  }, [b64Plain, b64UrlSafe]);

  const b64RoundTrip = useMemo(() => {
    try {
      return b64UrlSafe ? base64UrlDecode(b64Encoded) : base64Decode(b64Encoded);
    } catch {
      return '';
    }
  }, [b64Encoded, b64UrlSafe]);

  const entropy = useMemo(() => analyzePasswordEntropy(passwordInput), [passwordInput]);

  const tierTone =
    entropy.tier === 'FORT_KNOX' || entropy.tier === 'STRONG'
      ? 'emerald'
      : entropy.tier === 'MODERATE'
        ? 'amber'
        : 'rose';

  return (
    <div>
      <ToolHeader
        code="07"
        accent="cyan"
        title={t(lang, 'JWT HS256 & Web Crypto Security Lab', 'JWT Signer & Web Crypto Lab')}
        subtitle={t(
          lang,
          'Ký & xác thực chữ ký JWT HS256 bằng Web Crypto Subtle thật ngay trên trình duyệt, băm SHA-256/512, HMAC, sinh UUID v4/v7 (RFC 9562) và phân tích Entropy mật khẩu.',
          'Real SubtleCrypto HS256 JWT signer & verifier, SHA-256/SHA-512/HMAC digests, RFC 9562 sortable UUID v7 generator, Base64URL, and password crack-time analyzer.',
        )}
        actions={
          <SegmentedTabs<CryptoTab>
            value={tab}
            onChange={setTab}
            options={[
              { value: 'jwt', label: 'JWT HS256' },
              { value: 'hash', label: 'SHA / HMAC' },
              { value: 'uuid', label: 'UUID v7 & B64' },
              { value: 'entropy', label: t(lang, 'Entropy Mật khẩu', 'Password Entropy') },
            ]}
          />
        }
      />

      {tab === 'jwt' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 space-y-4">
            <Panel title={t(lang, 'Payload Claims & Khóa ký HS256 (Local Sandbox)', 'Payload Claims & HS256 Signing Key')}>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">
                    {t(lang, 'Khóa bí mật kiểm thử (chỉ dùng tại máy bạn)', 'Local Test Passphrase (never leaves browser)')}
                  </label>
                  <input
                    type="text"
                    value={jwtPassphrase}
                    onChange={(e) => setJwtPassphrase(e.target.value)}
                    className="input-pro w-full rounded-lg px-3 py-2 text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">
                    JWT Payload JSON
                  </label>
                  <textarea
                    rows={8}
                    value={jwtPayloadText}
                    onChange={(e) => setJwtPayloadText(e.target.value)}
                    spellCheck={false}
                    className="input-pro w-full rounded-lg p-3 font-mono-num text-xs"
                  />
                  {jwtSignError && <div className="text-xs text-rose-500 mt-1">{jwtSignError}</div>}
                </div>
              </div>
            </Panel>

            <Panel
              title={t(lang, 'Chuỗi JWT Compact (Có thể dán token bất kỳ để kiểm chứng)', 'Signed / Encoded JWT (Paste Any Token to Inspect)')}
              right={
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 font-mono-num text-[11px] px-2 py-0.5 rounded border ${
                      jwtVerified
                        ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                        : 'bg-rose-500/15 text-rose-500 border-rose-500/30'
                    }`}
                  >
                    <IconCheck className="w-3 h-3" />
                    {jwtVerified ? 'SIGNATURE VERIFIED' : 'SIGNATURE INVALID'}
                  </span>
                  <CopyButton text={jwtToken} label="Copy" copiedLabel="Copied" />
                </div>
              }
            >
              <textarea
                rows={4}
                value={jwtToken}
                onChange={(e) => setJwtToken(e.target.value)}
                spellCheck={false}
                className="input-pro w-full rounded-lg p-3 font-mono-num text-xs break-all"
              />
            </Panel>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <Panel title={t(lang, 'Giải mã Header, Claims & Trạng thái Hạn dùng', 'Decoded Header, Claims & Expiry Telemetry')}>
              {decodedJwt.validFormat ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <StatTile
                      label={t(lang, 'Trạng thái chữ ký', 'HS256 Verification')}
                      value={jwtVerified ? 'VALID' : 'INVALID'}
                      tone={jwtVerified ? 'emerald' : 'rose'}
                    />
                    <StatTile
                      label={t(lang, 'Hạn sử dụng (exp)', 'Token Expiry')}
                      value={
                        decodedJwt.isExpired === null
                          ? 'No exp'
                          : decodedJwt.isExpired
                            ? 'EXPIRED'
                            : 'ACTIVE'
                      }
                      sub={decodedJwt.expiresAtIso ?? undefined}
                      tone={decodedJwt.isExpired ? 'rose' : 'cyan'}
                    />
                  </div>
                  <div>
                    <div className="text-[11px] font-mono-num uppercase text-[var(--text-muted)] mb-1">
                      Decoded Header
                    </div>
                    <pre className="rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] p-3 font-mono-num text-xs overflow-x-auto">
                      {JSON.stringify(decodedJwt.header, null, 2)}
                    </pre>
                  </div>
                  <div>
                    <div className="text-[11px] font-mono-num uppercase text-[var(--text-muted)] mb-1">
                      Decoded Payload
                    </div>
                    <pre className="rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] p-3 font-mono-num text-xs overflow-x-auto">
                      {JSON.stringify(decodedJwt.payload, null, 2)}
                    </pre>
                  </div>
                </div>
              ) : (
                <div className="text-xs font-mono-num text-rose-500">{decodedJwt.error}</div>
              )}
            </Panel>
          </div>
        </div>
      )}

      {tab === 'hash' && (
        <div className="space-y-4">
          <Panel title={t(lang, 'Dữ liệu đầu vào & Khóa HMAC', 'Message Input & HMAC Key')}>
            <div className="space-y-3">
              <textarea
                rows={3}
                value={hashInput}
                onChange={(e) => setHashInput(e.target.value)}
                className="input-pro w-full rounded-lg p-3 font-mono-num text-xs"
              />
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  HMAC-SHA256 Signing Key
                </label>
                <input
                  type="text"
                  value={hmacKey}
                  onChange={(e) => setHmacKey(e.target.value)}
                  className="input-pro w-full rounded-lg px-3 py-2 font-mono-num text-xs"
                />
              </div>
            </div>
          </Panel>

          <div className="grid grid-cols-1 gap-3">
            {[
              ['SHA-256 Digest (256-bit)', sha256],
              ['HMAC-SHA256 Signature', hmac256],
              ['SHA-512 Digest (512-bit)', sha512],
            ].map(([label, val]) => (
              <Panel
                key={label}
                title={label}
                right={<CopyButton text={val} label="Copy Hex" copiedLabel="Copied" />}
              >
                <div className="font-mono-num text-xs break-all text-cyan-500">{val}</div>
              </Panel>
            ))}
          </div>
        </div>
      )}

      {tab === 'uuid' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 space-y-4">
            <Panel
              title="RFC 9562 UUID v7 (Time-Sortable Primary Keys)"
              right={
                <button
                  type="button"
                  onClick={() =>
                    setUuidsV7(Array.from({ length: 5 }, (_, i) => generateUuidV7(Date.now() + i * 5)))
                  }
                  className="inline-flex items-center gap-1 rounded-md bg-cyan-500/15 text-cyan-500 border border-cyan-500/30 px-2.5 py-1 text-xs font-medium cursor-pointer"
                >
                  <IconRefresh className="w-3.5 h-3.5" />
                  Regenerate
                </button>
              }
            >
              <div className="space-y-2">
                {uuidsV7.map((id) => (
                  <div
                    key={id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-[var(--bg-elevated)] px-3 py-2 border border-[var(--border-hairline)]"
                  >
                    <span className="font-mono-num text-xs truncate">{id}</span>
                    <CopyButton text={id} label="Copy" copiedLabel="OK" />
                  </div>
                ))}
              </div>
            </Panel>

            <Panel
              title="RFC 4122 UUID v4 (CSPRNG Random)"
              right={
                <button
                  type="button"
                  onClick={() => setUuidsV4(Array.from({ length: 5 }, () => generateUuidV4()))}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs cursor-pointer"
                >
                  <IconRefresh className="w-3.5 h-3.5" />
                  Regenerate
                </button>
              }
            >
              <div className="space-y-2">
                {uuidsV4.map((id) => (
                  <div
                    key={id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-[var(--bg-elevated)] px-3 py-2 border border-[var(--border-hairline)]"
                  >
                    <span className="font-mono-num text-xs truncate">{id}</span>
                    <CopyButton text={id} label="Copy" copiedLabel="OK" />
                  </div>
                ))}
              </div>
            </Panel>
          </div>

          <div className="lg:col-span-6">
            <Panel
              title="UTF-8 Base64 / Base64URL Codec"
              right={
                <SegmentedTabs<string>
                  value={b64UrlSafe ? 'url' : 'std'}
                  onChange={(v) => setB64UrlSafe(v === 'url')}
                  options={[
                    { value: 'url', label: 'Base64URL' },
                    { value: 'std', label: 'Standard Base64' },
                  ]}
                />
              }
            >
              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">
                    {t(lang, 'Văn bản gốc (UTF-8)', 'Plaintext Input (UTF-8)')}
                  </label>
                  <textarea
                    rows={4}
                    value={b64Plain}
                    onChange={(e) => setB64Plain(e.target.value)}
                    className="input-pro w-full rounded-lg p-3 font-mono-num text-xs"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-[var(--text-secondary)]">Encoded Output</span>
                    <CopyButton text={b64Encoded} label="Copy" copiedLabel="Copied" />
                  </div>
                  <div className="rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] p-3 font-mono-num text-xs break-all text-cyan-500">
                    {b64Encoded}
                  </div>
                </div>
                <div className="text-[11px] font-mono-num text-[var(--text-muted)]">
                  Round-trip verified: {b64RoundTrip === b64Plain ? 'MATCH 100%' : 'MISMATCH'}
                </div>
              </div>
            </Panel>
          </div>
        </div>
      )}

      {tab === 'entropy' && (
        <div className="space-y-4">
          <Panel
            title={t(lang, 'Kiểm định độ mạnh & Thời gian bẻ khóa mật khẩu', 'Password Entropy & Brute-Force Simulator')}
            right={
              <button
                type="button"
                onClick={() => setPasswordInput(generateStrongPassword(20))}
                className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold px-3 py-1.5 text-xs cursor-pointer"
              >
                <IconShield className="w-3.5 h-3.5" />
                {t(lang, 'Sinh mật khẩu 20 ký tự CSPRNG', 'Generate 20-Char CSPRNG')}
              </button>
            }
          >
            <div className="flex gap-2">
              <input
                type="text"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                className="input-pro flex-1 rounded-lg px-3 py-2.5 font-mono-num text-sm"
                placeholder="Type a password to analyze..."
              />
              <CopyButton text={passwordInput} label="Copy" copiedLabel="Copied" />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
              <StatTile
                label="Entropy"
                value={`${entropy.entropyBits} bits`}
                sub={`Tier: ${entropy.tier}`}
                tone={tierTone}
              />
              <StatTile
                label="Online (100/sec)"
                value={entropy.crackTimeOnline100ps}
                sub="Rate-limited API"
              />
              <StatTile
                label="Bcrypt (10K/sec)"
                value={entropy.crackTimeBcrypt10kps}
                sub="Salted slow hash"
                tone="amber"
              />
              <StatTile
                label="GPU Rig (10B/sec)"
                value={entropy.crackTimeGpu10Bps}
                sub="Unsalted fast leak"
                tone="cyan"
              />
            </div>

            <div className="flex flex-wrap gap-2 mt-4 text-xs font-mono-num">
              {[
                ['a-z', entropy.hasLower],
                ['A-Z', entropy.hasUpper],
                ['0-9', entropy.hasDigit],
                ['!@#$', entropy.hasSymbol],
                [`Len: ${entropy.length}`, entropy.length >= 12],
                [`Charset: ${entropy.charsetSize}`, entropy.charsetSize >= 62],
              ].map(([label, ok]) => (
                <span
                  key={String(label)}
                  className={`px-2.5 py-1 rounded-md border ${
                    ok
                      ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                  }`}
                >
                  {label}
                </span>
              ))}
            </div>

            {entropy.warnings.length > 0 && (
              <div className="mt-4 rounded-lg bg-rose-500/10 border border-rose-500/30 p-3 space-y-1">
                {entropy.warnings.map((w) => (
                  <div key={w} className="text-xs text-rose-400">
                    • {w}
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}
