import { useEffect, useState } from 'react';
import {
  computeAllDigestsAndSri,
  computeHmacSignature,
  decodeUuidV7Timestamp,
  generateUuidV7Batch,
  verifyHmacSignature,
  type HmacWorkbenchResult,
  type MultiDigestResult,
  type UuidV7Entry,
  type WebCryptoHashAlg,
} from '../engines/v5/hashHmacWorkbenchEngine';
import { t, type Lang } from '../i18n/toolsMeta';
import { IconRefresh } from '../components/Icons';
import { CopyButton, Panel, SegmentedTabs, StatTile, ToolHeader } from '../components/UiPrimitives';

export function HashHmacWorkbenchTool({ lang }: { lang: Lang }) {
  const [payload, setPayload] = useState('{"event":"invoice.paid","amount":5500000,"currency":"VND"}');
  const [assetUrl, setAssetUrl] = useState('https://cdn.tvtstudio.dev/sdk/v5.0/widget.min.js');
  const [hmacSecret, setHmacSecret] = useState('whsec_tvt_demo_key_2026');
  const [hmacAlg, setHmacAlg] = useState<WebCryptoHashAlg>('SHA-256');
  const [verifyInput, setVerifyInput] = useState('');
  const [verifyStatus, setVerifyStatus] = useState<boolean | null>(null);

  const [digests, setDigests] = useState<MultiDigestResult | null>(null);
  const [hmacResult, setHmacResult] = useState<HmacWorkbenchResult | null>(null);
  const [uuids, setUuids] = useState<UuidV7Entry[]>(() => generateUuidV7Batch(6));
  const [inspectUuid, setInspectUuid] = useState('');

  useEffect(() => {
    let active = true;
    computeAllDigestsAndSri(payload, assetUrl).then((res) => {
      if (active) setDigests(res);
    });
    return () => {
      active = false;
    };
  }, [payload, assetUrl]);

  useEffect(() => {
    let active = true;
    computeHmacSignature(hmacAlg, payload, hmacSecret).then((res) => {
      if (active) setHmacResult(res);
    });
    return () => {
      active = false;
    };
  }, [hmacAlg, payload, hmacSecret]);

  useEffect(() => {
    if (!verifyInput.trim()) {
      setVerifyStatus(null);
      return;
    }
    let active = true;
    verifyHmacSignature(hmacAlg, payload, hmacSecret, verifyInput).then((ok) => {
      if (active) setVerifyStatus(ok);
    });
    return () => {
      active = false;
    };
  }, [hmacAlg, payload, hmacSecret, verifyInput]);

  const decodedUuid = decodeUuidV7Timestamp(inspectUuid || uuids[0]?.uuid || '');

  return (
    <div className="space-y-5">
      <ToolHeader
        code="23"
        accent="cyan"
        title={t(lang, 'WebCrypto SHA-256/384/512, HMAC, SRI Integrity & UUIDv7', 'WebCrypto SHA-256/384/512, HMAC, SRI Integrity & UUIDv7 Workbench')}
        subtitle={t(
          lang,
          'Dùng trực tiếp WebCrypto crypto.subtle gốc của trình duyệt: băm SHA-256/384/512, ký & đối chiếu HMAC chống timing-attack, tạo khóa SRI <script integrity> và sinh chuỗi UUIDv7 RFC 9562.',
          'Hardware-accelerated browser WebCrypto crypto.subtle engine: SHA-256/384/512 digests, constant-time HMAC webhook signing/verification, W3C SRI <script> tags, and monotonic RFC 9562 UUIDv7 batching.',
        )}
        actions={
          <button
            type="button"
            onClick={() => setUuids(generateUuidV7Batch(6))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-600/35 bg-[var(--accent-cyan-soft)] text-accent-cyan px-3 py-1.5 text-xs font-semibold cursor-pointer"
          >
            <IconRefresh className="w-3.5 h-3.5" />
            {t(lang, 'Sinh Lô UUIDv7 Mới', 'Regenerate UUIDv7 Batch')}
          </button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label="WebCrypto API" value="crypto.subtle" sub="FIPS 180-4 / RFC 2104" tone="emerald" />
        <StatTile label={t(lang, 'Kích Thước Input', 'Payload Size')} value={`${digests?.inputBytes ?? 0} B`} sub="UTF-8 encoded" tone="cyan" />
        <StatTile label="HMAC Mode" value={`HMAC-${hmacAlg}`} sub={verifyStatus === null ? 'Ready to verify' : verifyStatus ? 'SIGNATURE VALID' : 'MISMATCH'} tone={verifyStatus === false ? 'rose' : 'amber'} />
        <StatTile label="UUIDv7 Monotonic" value={`${uuids.length} IDs`} sub="RFC 9562 · B-Tree friendly" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel title={t(lang, 'Dữ Liệu Nguồn & Băm SHA-256 / 384 / 512 + SRI', 'Source Payload, SHA Digests & W3C SRI Tag')} className="lg:col-span-6">
          <div className="space-y-3">
            <textarea
              rows={4}
              value={payload}
              onChange={(e) => setPayload(e.target.value)}
              className="input-pro w-full rounded-lg p-3 font-mono-num text-xs"
            />
            {digests && (
              <div className="space-y-2 font-mono-num text-[11px]">
                {(
                  [
                    ['SHA-256 (Hex)', digests.sha256Hex],
                    ['SHA-384 (Hex)', digests.sha384Hex],
                    ['SHA-512 (Hex)', digests.sha512Hex],
                    ['SRI Integrity (SHA-384)', digests.sriSha384],
                  ] as const
                ).map(([lbl, val]) => (
                  <div key={lbl} className="surface-elevated rounded-lg p-2.5">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] text-[var(--text-muted)] uppercase">{lbl}</span>
                      <CopyButton text={val} label="Copy" copiedLabel="OK" className="py-0.5 px-2 text-[10px]" />
                    </div>
                    <div className="break-all text-[var(--text-primary)]">{val}</div>
                  </div>
                ))}

                <div className="pt-1 space-y-1.5">
                  <label className="block text-[10px] uppercase text-[var(--text-muted)]">CDN Asset URL for SRI Tag</label>
                  <input
                    type="text"
                    value={assetUrl}
                    onChange={(e) => setAssetUrl(e.target.value)}
                    className="input-pro w-full rounded-lg px-2.5 py-1.5 text-xs"
                  />
                  <div className="surface-elevated rounded-lg p-2.5 flex items-start justify-between gap-2">
                    <code className="break-all text-accent-cyan">{digests.scriptTagHtml}</code>
                    <CopyButton text={digests.scriptTagHtml} label="Copy" copiedLabel="OK" className="shrink-0 py-0.5 px-2 text-[10px]" />
                  </div>
                </div>
              </div>
            )}
          </div>
        </Panel>

        <div className="lg:col-span-6 space-y-4">
          <Panel
            title={t(lang, 'Ký & Xác Thực HMAC Webhook (WebCrypto)', 'HMAC Webhook Signer & Constant-Time Verifier')}
            right={
              <SegmentedTabs<WebCryptoHashAlg>
                value={hmacAlg}
                onChange={setHmacAlg}
                options={[
                  { value: 'SHA-256', label: '256' },
                  { value: 'SHA-384', label: '384' },
                  { value: 'SHA-512', label: '512' },
                ]}
              />
            }
          >
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">HMAC Secret Key</label>
                <input
                  type="text"
                  value={hmacSecret}
                  onChange={(e) => setHmacSecret(e.target.value)}
                  className="input-pro w-full rounded-lg px-3 py-1.5 font-mono-num"
                />
              </div>
              {hmacResult && (
                <div className="surface-elevated rounded-lg p-2.5 font-mono-num text-[11px] space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="text-[var(--text-muted)]">HEX SIGNATURE</span>
                    <CopyButton text={hmacResult.hex} label="Copy" copiedLabel="OK" className="py-0.5 px-2 text-[10px]" />
                  </div>
                  <div className="break-all text-accent-amber">{hmacResult.hex}</div>
                  <div className="text-[var(--text-muted)] pt-1">BASE64: <span className="text-[var(--text-primary)] break-all">{hmacResult.base64}</span></div>
                </div>
              )}
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">
                  {t(lang, 'Dán chữ ký cần kiểm chứng (Hex hoặc Base64):', 'Paste Expected Signature to Verify:')}
                </label>
                <input
                  type="text"
                  value={verifyInput}
                  onChange={(e) => setVerifyInput(e.target.value)}
                  placeholder="sha256=..."
                  className="input-pro w-full rounded-lg px-3 py-1.5 font-mono-num"
                />
                {verifyStatus !== null && (
                  <div className={`mt-1.5 font-mono-num text-xs font-bold ${verifyStatus ? 'text-accent-emerald' : 'text-accent-rose'}`}>
                    {verifyStatus
                      ? t(lang, 'HỢP LỆ — Chữ ký HMAC khớp hoàn toàn (Constant-Time).', 'VALID — HMAC signature matches (Constant-Time).')
                      : t(lang, 'KHÔNG KHỚP — Dữ liệu hoặc khóa bí mật đã bị thay đổi.', 'INVALID — Signature mismatch or tampered payload.')}
                  </div>
                )}
              </div>
            </div>
          </Panel>

          <Panel title={t(lang, 'Bộ Sinh & Giải Mã Timestamp UUIDv7 (RFC 9562)', 'Monotonic RFC 9562 UUIDv7 Batch & Timestamp Decoder')}>
            <div className="space-y-2 font-mono-num text-[11px]">
              {uuids.map((u) => (
                <div key={u.uuid} className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-[var(--bg-elevated)]/60 border border-[var(--border-hairline)]">
                  <span className="text-accent-cyan truncate">{u.uuid}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] text-[var(--text-muted)] hidden sm:inline">{u.isoTimestamp}</span>
                    <CopyButton text={u.uuid} label="Copy" copiedLabel="OK" className="py-0.5 px-1.5 text-[10px]" />
                  </div>
                </div>
              ))}
              <div className="pt-2 hairline-t space-y-1.5">
                <input
                  type="text"
                  value={inspectUuid}
                  onChange={(e) => setInspectUuid(e.target.value)}
                  placeholder={t(lang, 'Dán UUIDv7 bất kỳ để trích xuất thời gian tạo...', 'Paste any UUIDv7 to extract creation timestamp...')}
                  className="input-pro w-full rounded-lg px-2.5 py-1.5 text-xs"
                />
                {decodedUuid && (
                  <div className="text-[11px] text-accent-emerald">
                    Decoded UTC: {decodedUuid.iso} ({decodedUuid.timestampMs} ms)
                  </div>
                )}
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
