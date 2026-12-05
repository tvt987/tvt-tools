import { useEffect } from 'react';
import { t, type Lang } from '../i18n/toolsMeta';
import { IconClose, IconKeyboard } from './Icons';

interface ShortcutRow {
  keys: readonly string[];
  labelVi: string;
  labelEn: string;
  noteVi: string;
  noteEn: string;
}

const SHORTCUTS: readonly ShortcutRow[] = [
  {
    keys: ['Ctrl', 'K'],
    labelVi: 'Mở Bảng Lệnh Nhanh (Fuzzy + Danh mục/Thẻ)',
    labelEn: 'Instant Fuzzy Command Palette (36 Tools)',
    noteVi: 'Lọc mờ theo danh mục/thẻ (@eng, @biz, #owasp), dùng ↑↓/Tab/Enter (Cmd+K trên macOS)',
    noteEn: 'Fuzzy category/tag filter (@eng, @biz, #owasp) with ↑↓/Tab/Enter (Cmd+K on macOS)',
  },
  {
    keys: ['Esc'],
    labelVi: 'Đóng hộp thoại / Về Trang Tổng Quan',
    labelEn: 'Close Modal / Return to Overview Hub',
    noteVi: 'Đóng overlay đang mở hoặc quay về Hub 36 công cụ khi không nhập liệu',
    noteEn: 'Dismiss active overlay, or navigate home from any tool workbench',
  },
  {
    keys: ['T'],
    labelVi: 'Đổi Giao Diện Sáng / Tối (Daylight ↔ Obsidian)',
    labelEn: 'Toggle Theme (Swiss Daylight ↔ Obsidian Dark)',
    noteVi: 'Áp dụng tức thì và lưu tùy chọn vào localStorage',
    noteEn: 'Instant theme switch persisted locally in browser storage',
  },
  {
    keys: ['L'],
    labelVi: 'Chuyển Ngôn Ngữ VI / EN',
    labelEn: 'Toggle Language VI / EN',
    noteVi: 'Chuyển toàn bộ giao diện & nhãn kỹ thuật giữa Tiếng Việt và English',
    noteEn: 'Switch entire studio UI & audit labels between Vietnamese and English',
  },
  {
    keys: ['?'],
    labelVi: 'Mở / Đóng Bảng Phím Tắt',
    labelEn: 'Toggle Keyboard Shortcuts Overlay',
    noteVi: 'Hoạt động ở mọi trang khi con trỏ không nằm trong ô nhập liệu',
    noteEn: 'Available anywhere outside active text inputs and editors',
  },
];

export function ShortcutsModal({
  open,
  onClose,
  lang,
}: {
  open: boolean;
  onClose: () => void;
  lang: Lang;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard Shortcuts"
      data-testid="shortcuts-modal"
    >
      <div
        className="w-full max-w-lg surface-panel modal-enter rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 hairline-b bg-[var(--bg-elevated)]/65">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-md bg-[var(--accent-amber-soft)] border border-[var(--accent-amber)]/35 flex items-center justify-center text-[var(--accent-amber)]">
              <IconKeyboard className="w-4 h-4" />
            </span>
            <div>
              <h2 className="font-display text-sm font-bold text-[var(--text-primary)] leading-tight">
                {t(lang, 'Phím Tắt Bàn Phím', 'Keyboard Shortcuts')}
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                {t(lang, 'Điều hướng tốc độ cao không cần chạm chuột', 'Precision keyboard-first studio navigation')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
            aria-label="Close keyboard shortcuts"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 space-y-1.5">
          {SHORTCUTS.map((item) => (
            <div
              key={item.keys.join('+')}
              className="flex items-center justify-between gap-4 rounded-lg px-3 py-2.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/45"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  {lang === 'vi' ? item.labelVi : item.labelEn}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                  {lang === 'vi' ? item.noteVi : item.noteEn}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {item.keys.map((k, idx) => (
                  <span key={k} className="inline-flex items-center gap-1">
                    <kbd className="font-mono-num text-[11px] font-bold px-2 py-1 rounded-md bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--text-primary)] shadow-2xs min-w-[26px] text-center">
                      {k}
                    </kbd>
                    {idx < item.keys.length - 1 && (
                      <span className="text-[10px] text-[var(--text-muted)]">+</span>
                    )}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between px-4 py-2.5 text-[11px] font-mono-num text-[var(--text-muted)] hairline-t bg-[var(--bg-elevated)]/60">
          <span>{t(lang, 'Nhấn ? hoặc Esc để đóng', 'Press ? or Esc to close')}</span>
          <span>TVT PRO TOOLS v8.0</span>
        </div>
      </div>
    </div>
  );
}
