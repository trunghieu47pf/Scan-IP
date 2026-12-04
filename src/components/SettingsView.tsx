import React, {useState} from 'react';
import {
  Check,
  Copy,
  Download,
  Moon,
  Palette,
  Server,
  Smartphone,
  Sun,
  Trash2,
} from 'lucide-react';
import {AppSettings} from '../types/network';
import {LOCAL_BRIDGE_SCRIPT} from '../utils/networkScanner';
import {THEME_LIST, ThemePalette} from '../utils/themes';
import {PWAInstallButton} from './PWAInstallButton';

interface SettingsViewProps {
  settings: AppSettings;
  palette: ThemePalette;
  wakeLockSupported: boolean;
  isWakeLocked: boolean;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onClearHistory: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  palette,
  wakeLockSupported,
  isWakeLocked,
  onUpdateSettings,
  onClearHistory,
}) => {
  const [bridgeStatus, setBridgeStatus] = useState<string | null>(null);
  const [copiedScript, setCopiedScript] = useState(false);

  const handleTestBridge = async () => {
    setBridgeStatus('Đang kiểm tra kết nối Local Bridge...');
    try {
      const clean = settings.bridgeUrl.replace(/\/+$/, '');
      const res = await fetch(`${clean}/health`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as {ok?: boolean};
      setBridgeStatus(
        data.ok
          ? 'Kết nối Local Bridge thành công — Sẵn sàng quét ARP/MAC đầy đủ.'
          : 'Phản hồi không hợp lệ từ Local Bridge.',
      );
    } catch {
      setBridgeStatus(
        'Không thể kết nối tới Local Bridge. Hãy đảm bảo script bridge.mjs đang chạy trên Termux hoặc PC.',
      );
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(LOCAL_BRIDGE_SCRIPT);
      setCopiedScript(true);
      window.setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      // Ignore
    }
  };

  const handleDownloadScript = () => {
    const blob = new Blob([LOCAL_BRIDGE_SCRIPT], {
      type: 'text/javascript;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'bridge.mjs';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Install PWA on Android 16 */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div
            className={`h-10 w-10 rounded-2xl flex items-center justify-center shrink-0 ${palette.accentSoftBg} ${palette.accentText}`}
          >
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900 dark:text-slate-50">
              Cài đặt lên điện thoại Android 16
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Chạy độc lập ngoài màn hình chính như ứng dụng gốc, hỗ trợ quét ngoại tuyến.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <PWAInstallButton palette={palette} variant="card" />
          <a
            href="/Scaner-IP-V1.0.apk"
            download="Scaner-IP-V1.0.apk"
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800`}
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>Tải file APK (V1.0)</span>
          </a>
        </div>
      </section>

      {/* Appearance & Theme */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-50">
          <Palette className="h-4 w-4 text-slate-500" />
          <h2>Giao diện Android 16</h2>
        </div>

        <div className="flex items-center justify-between gap-4 py-1">
          <div>
            <div className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Chế độ nền tối (AMOLED Dark)
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Tiết kiệm pin trên màn hình OLED và dễ đọc ban đêm.
            </div>
          </div>
          <button
            type="button"
            onClick={() => onUpdateSettings({darkMode: !settings.darkMode})}
            className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold flex items-center gap-2 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {settings.darkMode ? (
              <>
                <Sun className="h-4 w-4" />
                <span>Chuyển Sáng</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4" />
                <span>Chuyển Tối</span>
              </>
            )}
          </button>
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2.5">
            Màu nhấn Dynamic Color
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {THEME_LIST.map((theme) => {
              const active = settings.themeId === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => onUpdateSettings({themeId: theme.id})}
                  className={`min-h-[44px] px-3 rounded-xl border flex items-center gap-2.5 text-xs font-medium transition-colors ${
                    active
                      ? `${theme.accentSoftBg} ${theme.accentSoftText} ${theme.accentBorder}`
                      : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full shrink-0"
                    style={{backgroundColor: theme.swatchHex}}
                  />
                  <span className="truncate">{theme.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Scanner Performance Settings */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 space-y-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-50">
          Thông số bộ quét IP
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <span className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5">
              Thời gian chờ mỗi IP (Timeout)
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {[600, 900, 1400, 2000].map((ms) => (
                <button
                  key={ms}
                  type="button"
                  onClick={() => onUpdateSettings({timeoutMs: ms})}
                  className={`min-h-[42px] rounded-xl font-mono text-xs font-medium border transition-colors ${
                    settings.timeoutMs === ms
                      ? `${palette.accentSoftBg} ${palette.accentSoftText} ${palette.accentBorder}`
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {ms}ms
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5">
              Số luồng quét song song
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {[8, 16, 24, 32].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onUpdateSettings({concurrency: c})}
                  className={`min-h-[42px] rounded-xl font-mono text-xs font-medium border transition-colors ${
                    settings.concurrency === c
                      ? `${palette.accentSoftBg} ${palette.accentSoftText} ${palette.accentBorder}`
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Rung phản hồi khi tìm thấy thiết bị
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Phản hồi xúc giác ngắn trên điện thoại Android.
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.vibrationEnabled}
              onClick={() =>
                onUpdateSettings({vibrationEnabled: !settings.vibrationEnabled})
              }
              className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold border transition-colors ${
                settings.vibrationEnabled
                  ? `${palette.accentSoftBg} ${palette.accentSoftText} ${palette.accentBorder}`
                  : 'border-slate-200 dark:border-slate-800 text-slate-500'
              }`}
            >
              {settings.vibrationEnabled ? 'Đang bật' : 'Đã tắt'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Giữ sáng màn hình khi đang quét
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {wakeLockSupported
                  ? isWakeLocked
                    ? 'Đang giữ sáng màn hình.'
                    : 'Ngăn Android tắt màn hình giữa chừng khi quét dải lớn.'
                  : 'Trình duyệt hiện tại không hỗ trợ Screen Wake Lock.'}
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.wakeLockEnabled}
              disabled={!wakeLockSupported}
              onClick={() =>
                onUpdateSettings({wakeLockEnabled: !settings.wakeLockEnabled})
              }
              className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold border transition-colors disabled:opacity-40 ${
                settings.wakeLockEnabled
                  ? `${palette.accentSoftBg} ${palette.accentSoftText} ${palette.accentBorder}`
                  : 'border-slate-200 dark:border-slate-800 text-slate-500'
              }`}
            >
              {settings.wakeLockEnabled ? 'Đang bật' : 'Đã tắt'}
            </button>
          </div>
        </div>
      </section>

      {/* Optional Local Bridge for Full ARP / MAC on Android 16 Termux */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0">
            <Server className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-50">
              Local Bridge (Tùy chọn cho ARP & MAC đầy đủ)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Trình duyệt Android 16 giới hạn truy cập bảng ARP và cổng HTTP thuần từ HTTPS. Chạy script Node nhỏ trên Termux hoặc PC để mở khóa quét TCP & MAC đầy đủ.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="url"
            value={settings.bridgeUrl}
            onChange={(e) => onUpdateSettings({bridgeUrl: e.target.value})}
            placeholder="http://127.0.0.1:8765"
            className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm font-mono text-slate-900 dark:text-slate-100"
          />
          <button
            type="button"
            onClick={handleTestBridge}
            className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            Kiểm tra Bridge
          </button>
        </div>

        {bridgeStatus && (
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {bridgeStatus}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyScript}
            className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
          >
            {copiedScript ? (
              <Check className="h-4 w-4 text-emerald-500" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
            <span>{copiedScript ? 'Đã chép script' : 'Chép mã bridge.mjs'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadScript}
            className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
          >
            <Download className="h-4 w-4" />
            <span>Tải bridge.mjs</span>
          </button>
        </div>
      </section>

      {/* Clear Data */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-50">
            Xóa lịch sử các lần quét
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Giữ nguyên danh sách thiết bị đã lưu tên, chỉ xóa nhật ký quét gần đây.
          </p>
        </div>
        <button
          type="button"
          onClick={onClearHistory}
          className="min-h-[44px] px-4 rounded-xl border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-semibold flex items-center gap-1.5 shrink-0"
        >
          <Trash2 className="h-4 w-4" />
          <span>Xóa lịch sử</span>
        </button>
      </section>

      {/* App Info */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 space-y-2 text-xs">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-50">
          Thông tin ứng dụng
        </h2>
        <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
          <span>Thiết kế bởi Trung Hiếu</span>
          <span className="font-mono tabular-nums">0984921090 · Phiên bản V1.0</span>
        </div>
      </section>
    </div>
  );
};
