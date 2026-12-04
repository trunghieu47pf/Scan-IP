import React, {useEffect, useState} from 'react';
import {
  Activity,
  BookmarkCheck,
  Check,
  Copy,
  ExternalLink,
  Trash2,
  X,
} from 'lucide-react';
import {DeviceCategory, DiscoveredHost, SavedDevice} from '../types/network';
import {DEVICE_CATEGORIES, getCategoryMeta} from '../utils/deviceMeta';
import {getServiceName} from '../utils/networkScanner';
import {lookupOuiVendor} from '../utils/ouiLookup';
import {ThemePalette} from '../utils/themes';

interface HostDetailSheetProps {
  host: DiscoveredHost | null;
  savedDevice?: SavedDevice;
  palette: ThemePalette;
  onClose: () => void;
  onSaveDevice: (device: SavedDevice) => void;
  onRemoveSavedDevice: (ip: string) => void;
  onInspectTools: (ip: string) => void;
}

export const HostDetailSheet: React.FC<HostDetailSheetProps> = ({
  host,
  savedDevice,
  palette,
  onClose,
  onSaveDevice,
  onRemoveSavedDevice,
  onInspectTools,
}) => {
  const [customName, setCustomName] = useState('');
  const [category, setCategory] = useState<DeviceCategory>('unknown');
  const [mac, setMac] = useState('');
  const [notes, setNotes] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!host) return;
    setCustomName(
      savedDevice?.customName ||
        host.hostname ||
        (host.isGateway ? 'Router Wi-Fi chính' : ''),
    );
    setCategory(
      savedDevice?.category || (host.isGateway ? 'router' : 'unknown'),
    );
    setMac(savedDevice?.mac || host.mac || '');
    setNotes(savedDevice?.notes || '');
    setCopied(false);
  }, [host, savedDevice]);

  if (!host) return null;

  const macLookup = mac.trim() ? lookupOuiVendor(mac) : null;
  const resolvedVendor =
    macLookup?.vendor || savedDevice?.vendor || host.vendor || null;
  const catMeta = getCategoryMeta(category);
  const CatIcon = catMeta.icon;

  const handleCopyIp = async () => {
    try {
      await navigator.clipboard.writeText(host.ip);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = customName.trim() || `Thiết bị ${host.ip}`;
    onSaveDevice({
      ip: host.ip,
      customName: trimmedName,
      category,
      mac: macLookup?.normalized || (mac.trim() || undefined),
      vendor: resolvedVendor || undefined,
      notes: notes.trim() || undefined,
      lastSeenAt: host.detectedAt,
      lastRttMs: host.rttMs,
      openPorts: host.openPorts,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="host-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl pb-safe">
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        <div className="px-5 pt-4 pb-4 border-b border-slate-200/80 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 ${palette.accentSoftBg} ${palette.accentText}`}
            >
              <CatIcon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="host-detail-title"
                className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50 truncate"
              >
                {host.ip}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {host.status === 'online' ? 'Trực tuyến' : 'Có phản hồi'} ·{' '}
                <span className="font-mono tabular-nums">{host.rttMs} ms</span>
                {host.isGateway ? ' · Cổng mặc định' : ''}
                {host.isSelf ? ' · Thiết bị này' : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-1 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Quick Actions Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={handleCopyIp}
              className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              {copied ? (
                <Check className="h-4 w-4 text-emerald-500" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span>{copied ? 'Đã chép' : 'Chép IP'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onInspectTools(host.ip);
                onClose();
              }}
              className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Activity className="h-4 w-4" />
              <span>Ping & Cổng</span>
            </button>

            <a
              href={`http://${host.ip}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <ExternalLink className="h-4 w-4" />
              <span>Mở HTTP</span>
            </a>

            <a
              href={`https://${host.ip}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <ExternalLink className="h-4 w-4" />
              <span>Mở HTTPS</span>
            </a>
          </div>

          {/* Technical Diagnostics */}
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">
                Phương thức phát hiện
              </span>
              <span className="font-medium text-slate-800 dark:text-slate-200 text-right">
                {host.probeNote}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">
                Cổng phản hồi
              </span>
              <span className="font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200 text-right">
                {host.openPorts.length > 0
                  ? host.openPorts
                      .map((p) => `${p} (${getServiceName(p)})`)
                      .join(', ')
                  : 'Chưa phát hiện cổng mở rõ ràng'}
              </span>
            </div>
            {resolvedVendor && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">
                  Nhà sản xuất (OUI)
                </span>
                <span className="font-medium text-slate-800 dark:text-slate-200 text-right">
                  {resolvedVendor}
                </span>
              </div>
            )}
          </div>

          {/* Save / Label Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="device-name-input"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Tên gợi nhớ thiết bị
              </label>
              <input
                id="device-name-input"
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Ví dụ: Router phòng khách, TV Sony, NAS..."
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Phân loại thiết bị
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {DEVICE_CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-colors text-left ${
                        active
                          ? `${palette.accentSoftBg} ${palette.accentSoftText} ${palette.accentBorder}`
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="device-mac-input"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Địa chỉ MAC (tùy chọn)
                </label>
                <input
                  id="device-mac-input"
                  type="text"
                  value={mac}
                  onChange={(e) => setMac(e.target.value)}
                  placeholder="AA:BB:CC:DD:EE:FF"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                />
              </div>
              <div>
                <label
                  htmlFor="device-notes-input"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Ghi chú vị trí
                </label>
                <input
                  id="device-notes-input"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Tầng 2, cổng LAN 1..."
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              {savedDevice && (
                <button
                  type="button"
                  onClick={() => {
                    onRemoveSavedDevice(host.ip);
                    onClose();
                  }}
                  className="min-h-[46px] px-4 rounded-2xl border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-sm font-medium flex items-center justify-center gap-1.5 transition-colors shrink-0"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Xóa lưu</span>
                </button>
              )}
              <button
                type="submit"
                className={`flex-1 min-h-[46px] px-5 rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 transition-transform active:scale-[0.98] ${palette.accentBg} ${palette.accentBgHover} ${palette.accentOnBg}`}
              >
                <BookmarkCheck className="h-4 w-4" />
                <span>{savedDevice ? 'Cập nhật thiết bị' : 'Lưu thiết bị'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
