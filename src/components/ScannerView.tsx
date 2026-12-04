import React, {useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  ArrowUpDown,
  Bookmark,
  ChevronRight,
  Download,
  History,
  Radar,
  RefreshCw,
  Search,
  Square,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  AppSettings,
  DiscoveredHost,
  SavedDevice,
  ScanHistoryItem,
  ScanMethod,
  WifiConnectionInfo,
} from '../types/network';
import {getCategoryMeta} from '../utils/deviceMeta';
import {
  COMMON_LAN_SUBNETS,
  isValidSubnetPrefix,
  runMultiSubnetScan,
  runNetworkScan,
  sortHostsByIp,
  triggerHaptic,
} from '../utils/networkScanner';
import {ThemePalette} from '../utils/themes';
import {HostDetailSheet} from './HostDetailSheet';

interface ScannerViewProps {
  settings: AppSettings;
  palette: ThemePalette;
  wifiInfo: WifiConnectionInfo;
  refreshingWifi: boolean;
  savedDevices: Record<string, SavedDevice>;
  scanHistory: ScanHistoryItem[];
  onRefreshWifi: () => void;
  onSaveDevice: (device: SavedDevice) => void;
  onRemoveSavedDevice: (ip: string) => void;
  onRecordScanHistory: (item: ScanHistoryItem) => void;
  onScanningChange: (scanning: boolean) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onInspectTools: (ip: string) => void;
}

type HostFilter = 'all' | 'online' | 'saved';
type SortBy = 'ip' | 'rtt' | 'ports';

const QUICK_SUBNETS = [
  '192.168.1',
  '192.168.0',
  '192.168.2',
  '10.0.0',
  '172.16.0',
];

export const ScannerView: React.FC<ScannerViewProps> = ({
  settings,
  palette,
  wifiInfo,
  refreshingWifi,
  savedDevices,
  scanHistory,
  onRefreshWifi,
  onSaveDevice,
  onRemoveSavedDevice,
  onRecordScanHistory,
  onScanningChange,
  onUpdateSettings,
  onInspectTools,
}) => {
  const [subnetPrefix, setSubnetPrefix] = useState(
    () => wifiInfo.suggestedSubnet || '192.168.1',
  );
  const [scanAllSubnets, setScanAllSubnets] = useState(false);
  const [autoStrategy, setAutoStrategy] = useState<'smart' | 'exhaustive'>(
    'smart',
  );
  const [startOctet, setStartOctet] = useState(1);
  const [endOctet, setEndOctet] = useState(254);

  const [isScanning, setIsScanning] = useState(false);
  const [progress, setProgress] = useState({
    scanned: 0,
    total: 0,
    currentIp: '',
    phaseLabel: '',
  });
  const [hosts, setHosts] = useState<DiscoveredHost[]>([]);
  const [lastDurationMs, setLastDurationMs] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hasScannedOnce, setHasScannedOnce] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<HostFilter>('all');
  const [sortBy, setSortBy] = useState<SortBy>('ip');
  const [selectedHost, setSelectedHost] = useState<DiscoveredHost | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const handleStartScan = async () => {
    const cleanPrefix = subnetPrefix.trim().replace(/\.+$/, '');
    if (!scanAllSubnets && !isValidSubnetPrefix(cleanPrefix)) {
      setErrorMsg(
        'Dải mạng không hợp lệ. Nhập 3 nhóm số đầu (ví dụ: 192.168.1).',
      );
      return;
    }

    const safeStart = Math.max(1, Math.min(254, Number(startOctet) || 1));
    const safeEnd = Math.max(safeStart, Math.min(254, Number(endOctet) || 254));
    setStartOctet(safeStart);
    setEndOctet(safeEnd);

    setErrorMsg(null);
    setNotice(null);
    setHosts([]);
    setLastDurationMs(null);
    setHasScannedOnce(true);

    const controller = new AbortController();
    abortRef.current = controller;
    setIsScanning(true);
    onScanningChange(true);
    setProgress({
      scanned: 0,
      total: scanAllSubnets
        ? COMMON_LAN_SUBNETS.length * (safeEnd - safeStart + 1)
        : safeEnd - safeStart + 1,
      currentIp: scanAllSubnets
        ? `${wifiInfo.suggestedSubnet || '192.168.1'}.${safeStart}`
        : `${cleanPrefix}.${safeStart}`,
      phaseLabel: scanAllSubnets
        ? autoStrategy === 'smart'
          ? 'Đang dò gateway các dải...'
          : `Đang quét ${COMMON_LAN_SUBNETS.length} dải IP`
        : '',
    });

    triggerHaptic(16, settings.vibrationEnabled);

    try {
      if (scanAllSubnets) {
        const result = await runMultiSubnetScan(
          {
            suggestedSubnet: wifiInfo.suggestedSubnet,
            startOctet: safeStart,
            endOctet: safeEnd,
            ports: settings.probePorts,
            timeoutMs: settings.timeoutMs,
            concurrency: settings.concurrency,
            method: settings.scanMethod,
            bridgeUrl: settings.bridgeUrl,
            localIp: wifiInfo.localIp,
            strategy: autoStrategy,
          },
          {
            onProgress: (scanned, total, currentIp, phaseLabel) => {
              setProgress({scanned, total, currentIp, phaseLabel});
            },
            onHostFound: (host) => {
              triggerHaptic(10, settings.vibrationEnabled);
              setHosts((prev) => {
                const filtered = prev.filter((h) => h.ip !== host.ip);
                return sortHostsByIp([...filtered, host]);
              });
            },
            onSandboxNotice: (msg) => {
              setNotice(msg);
            },
          },
          controller.signal,
        );

        setHosts(result.hosts);
        setLastDurationMs(result.durationMs);

        if (!controller.signal.aborted) {
          triggerHaptic([18, 40, 18], settings.vibrationEnabled);
          onRecordScanHistory({
            id: `scan-${Date.now()}`,
            subnet: result.scannedSubnets[0] || '192.168.1',
            rangeLabel: `Tự động ${result.scannedSubnets.length} dải (.${safeStart}–.${safeEnd})`,
            startedAt: Date.now(),
            durationMs: result.durationMs,
            totalScanned: result.totalScanned,
            foundCount: result.hosts.length,
            method: settings.scanMethod,
            hosts: result.hosts,
          });
        }
      } else {
        const result = await runNetworkScan(
          {
            subnetPrefix: cleanPrefix,
            startOctet: safeStart,
            endOctet: safeEnd,
            ports: settings.probePorts,
            timeoutMs: settings.timeoutMs,
            concurrency: settings.concurrency,
            method: settings.scanMethod,
            bridgeUrl: settings.bridgeUrl,
            localIp: wifiInfo.localIp,
          },
          {
            onProgress: (scanned, total, currentIp) => {
              setProgress({scanned, total, currentIp, phaseLabel: ''});
            },
            onHostFound: (host) => {
              triggerHaptic(10, settings.vibrationEnabled);
              setHosts((prev) => {
                const filtered = prev.filter((h) => h.ip !== host.ip);
                return sortHostsByIp([...filtered, host]);
              });
            },
            onSandboxNotice: (msg) => {
              setNotice(msg);
            },
          },
          controller.signal,
        );

        setHosts(result.hosts);
        setLastDurationMs(result.durationMs);

        if (!controller.signal.aborted) {
          triggerHaptic([18, 40, 18], settings.vibrationEnabled);
          onRecordScanHistory({
            id: `scan-${Date.now()}`,
            subnet: cleanPrefix,
            rangeLabel: `${cleanPrefix}.${safeStart}–${safeEnd}`,
            startedAt: Date.now(),
            durationMs: result.durationMs,
            totalScanned: result.totalScanned,
            foundCount: result.hosts.length,
            method: settings.scanMethod,
            hosts: result.hosts,
          });
        }
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Không thể hoàn tất quá trình quét mạng.',
        );
      }
    } finally {
      setIsScanning(false);
      onScanningChange(false);
      abortRef.current = null;
    }
  };

  const handleStopScan = () => {
    abortRef.current?.abort();
    setIsScanning(false);
    onScanningChange(false);
    triggerHaptic(20, settings.vibrationEnabled);
  };

  const handleApplySuggestedSubnet = () => {
    onRefreshWifi();
    if (wifiInfo.suggestedSubnet) {
      setSubnetPrefix(wifiInfo.suggestedSubnet);
    }
  };

  const filteredHosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = hosts.filter((h) => {
      const saved = savedDevices[h.ip];
      if (filter === 'online' && h.status !== 'online') return false;
      if (filter === 'saved' && !saved) return false;
      if (!q) return true;
      return (
        h.ip.toLowerCase().includes(q) ||
        (saved?.customName || '').toLowerCase().includes(q) ||
        (h.vendor || saved?.vendor || '').toLowerCase().includes(q) ||
        (h.mac || saved?.mac || '').toLowerCase().includes(q) ||
        h.openPorts.some((p) => String(p).includes(q))
      );
    });

    if (sortBy === 'rtt') {
      return [...list].sort((a, b) => a.rttMs - b.rttMs);
    }
    if (sortBy === 'ports') {
      return [...list].sort(
        (a, b) => b.openPorts.length - a.openPorts.length || a.octet - b.octet,
      );
    }
    return sortHostsByIp(list);
  }, [hosts, savedDevices, filter, searchQuery, sortBy]);

  const avgRtt = useMemo(() => {
    if (hosts.length === 0) return null;
    const sum = hosts.reduce((acc, h) => acc + h.rttMs, 0);
    return Math.round(sum / hosts.length);
  }, [hosts]);

  const handleExport = (format: 'csv' | 'json') => {
    if (hosts.length === 0) return;
    let content = '';
    let mime = 'text/plain;charset=utf-8';
    const filename = `scaner-ip-${subnetPrefix}-${new Date().toISOString().slice(0, 10)}.${format}`;

    if (format === 'json') {
      const enriched = hosts.map((h) => ({
        ...h,
        customName: savedDevices[h.ip]?.customName || null,
        category: savedDevices[h.ip]?.category || null,
      }));
      content = JSON.stringify(enriched, null, 2);
      mime = 'application/json;charset=utf-8';
    } else {
      const rows = [
        ['IP', 'Ten thiet bi', 'Trang thai', 'RTT (ms)', 'Cong mo', 'MAC', 'Hang san xuat'].join(','),
        ...hosts.map((h) => {
          const saved = savedDevices[h.ip];
          return [
            h.ip,
            `"${(saved?.customName || h.hostname || '').replace(/"/g, '""')}"`,
            h.status,
            h.rttMs,
            `"${h.openPorts.join(' ')}"`,
            h.mac || saved?.mac || '',
            `"${(h.vendor || saved?.vendor || '').replace(/"/g, '""')}"`,
          ].join(',');
        }),
      ];
      content = rows.join('\n');
      mime = 'text/csv;charset=utf-8';
    }

    const blob = new Blob([content], {type: mime});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const progressPct =
    progress.total > 0
      ? Math.min(100, Math.round((progress.scanned / progress.total) * 100))
      : 0;

  const networkTypeLabel =
    wifiInfo.type === 'wifi'
      ? 'Đang kết nối Wi-Fi'
      : wifiInfo.type === 'cellular'
        ? 'Đang dùng dữ liệu di động'
        : wifiInfo.online
          ? 'Mạng khả dụng'
          : 'Ngoại tuyến';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: Network Overview & Scan Controls */}
      <section className="lg:col-span-5 space-y-4">
        {/* Wi-Fi Environment Card */}
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 ${
                  wifiInfo.online
                    ? `${palette.accentSoftBg} ${palette.accentText}`
                    : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                }`}
              >
                {wifiInfo.online ? (
                  <Wifi className="h-5 w-5" />
                ) : (
                  <WifiOff className="h-5 w-5" />
                )}
              </div>
              <div className="min-w-0">
                <h1 className="text-base font-bold text-slate-900 dark:text-slate-50 truncate">
                  {networkTypeLabel}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {wifiInfo.localIp ? (
                    <>
                      IP máy:{' '}
                      <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-200">
                        {wifiInfo.localIp}
                      </span>
                    </>
                  ) : wifiInfo.mdnsHost ? (
                    <>
                      Ẩn danh mDNS:{' '}
                      <span className="font-mono text-slate-700 dark:text-slate-200">
                        {wifiInfo.mdnsHost}
                      </span>
                    </>
                  ) : (
                    'Chọn dải mạng Wi-Fi nội bộ bên dưới'
                  )}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleApplySuggestedSubnet}
              disabled={refreshingWifi}
              aria-label="Làm mới thông tin Wi-Fi"
              className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshingWifi ? 'animate-spin' : ''}`}
              />
            </button>
          </div>

          <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Dải gợi ý:{' '}
              <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                {wifiInfo.suggestedSubnet}.0/24
              </strong>
            </span>
            {wifiInfo.downlinkMbps !== undefined && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {wifiInfo.downlinkMbps} Mbps
                </span>
              </>
            )}
            {wifiInfo.rttMs !== undefined && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  RTT {wifiInfo.rttMs} ms
                </span>
              </>
            )}
          </div>
        </div>

        {/* Scan Config Card */}
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
              Cấu hình dải IP quét
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {scanAllSubnets
                ? `${COMMON_LAN_SUBNETS.length} dải tự động`
                : `${endOctet - startOctet + 1} địa chỉ`}
            </span>
          </div>

          {/* Quick Subnet Buttons + Auto All Subnets */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={isScanning}
              onClick={() => setScanAllSubnets(true)}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                scanAllSubnets
                  ? `${palette.accentSoftBg} ${palette.accentSoftText} border ${palette.accentBorder}`
                  : 'border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Tất cả dải (Tự động)
            </button>

            {QUICK_SUBNETS.map((prefix) => {
              const active = !scanAllSubnets && subnetPrefix === prefix;
              return (
                <button
                  key={prefix}
                  type="button"
                  disabled={isScanning}
                  onClick={() => {
                    setScanAllSubnets(false);
                    setSubnetPrefix(prefix);
                  }}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-mono font-medium whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? `${palette.accentSoftBg} ${palette.accentSoftText} border ${palette.accentBorder}`
                      : 'border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {prefix}.x
                </button>
              );
            })}
          </div>

          {scanAllSubnets && (
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-2.5">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900">
                <button
                  type="button"
                  disabled={isScanning}
                  onClick={() => setAutoStrategy('smart')}
                  className={`min-h-[38px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    autoStrategy === 'smart'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Tự dò dải hoạt động
                </button>
                <button
                  type="button"
                  disabled={isScanning}
                  onClick={() => setAutoStrategy('exhaustive')}
                  className={`min-h-[38px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    autoStrategy === 'exhaustive'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Quét tuần tự 16 dải
                </button>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {autoStrategy === 'smart'
                  ? 'Tự kiểm tra gateway trên 16 dải mạng Wi-Fi phổ biến (192.168.1.x, 0.x, 31.x, 50.x, 100.x, 10.0.0.x, 172.16.0.x...), sau đó quét sâu dải đang dùng.'
                  : 'Quét lần lượt từng địa chỉ trong cả 16 dải Wi-Fi phổ biến theo phạm vi Từ–Đến bên dưới.'}
              </p>
            </div>
          )}

          {/* Prefix + Start/End Inputs */}
          <div className="grid grid-cols-12 gap-2.5">
            {!scanAllSubnets && (
              <div className="col-span-6">
                <label
                  htmlFor="subnet-prefix"
                  className="block text-xs text-slate-500 dark:text-slate-400 mb-1"
                >
                  Tiền tố mạng
                </label>
                <input
                  id="subnet-prefix"
                  type="text"
                  inputMode="decimal"
                  disabled={isScanning}
                  value={subnetPrefix}
                  onChange={(e) => setSubnetPrefix(e.target.value)}
                  placeholder="192.168.1"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                />
              </div>
            )}

            <div className={scanAllSubnets ? 'col-span-6' : 'col-span-3'}>
              <label
                htmlFor="octet-start"
                className="block text-xs text-slate-500 dark:text-slate-400 mb-1"
              >
                Từ (.1)
              </label>
              <input
                id="octet-start"
                type="number"
                min={1}
                max={254}
                disabled={isScanning}
                value={startOctet}
                onChange={(e) => setStartOctet(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
              />
            </div>

            <div className={scanAllSubnets ? 'col-span-6' : 'col-span-3'}>
              <label
                htmlFor="octet-end"
                className="block text-xs text-slate-500 dark:text-slate-400 mb-1"
              >
                Đến (.254)
              </label>
              <input
                id="octet-end"
                type="number"
                min={1}
                max={254}
                disabled={isScanning}
                value={endOctet}
                onChange={(e) => setEndOctet(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
              />
            </div>
          </div>

          {/* Quick Range Presets */}
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              Phạm vi nhanh:
            </span>
            <div className="flex items-center gap-1.5">
              {[
                {label: '1–50', s: 1, e: 50},
                {label: '1–128', s: 1, e: 128},
                {label: '1–254', s: 1, e: 254},
              ].map((r) => (
                <button
                  key={r.label}
                  type="button"
                  disabled={isScanning}
                  onClick={() => {
                    setStartOctet(r.s);
                    setEndOctet(r.e);
                  }}
                  className={`min-h-[36px] px-2.5 rounded-lg font-mono tabular-nums transition-colors ${
                    startOctet === r.s && endOctet === r.e
                      ? `${palette.accentSoftBg} ${palette.accentSoftText} font-semibold`
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {/* Scan Method Segmented Switch */}
          <div>
            <span className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5">
              Phương thức quét
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950">
              {(
                [
                  {id: 'web-probe', label: 'Trực tiếp (Web)'},
                  {id: 'local-bridge', label: 'Local Bridge (ARP)'},
                ] as {id: ScanMethod; label: string}[]
              ).map((m) => {
                const active = settings.scanMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={isScanning}
                    onClick={() => onUpdateSettings({scanMethod: m.id})}
                    className={`min-h-[40px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Primary Scan Action CTA */}
          {!isScanning ? (
            <button
              type="button"
              onClick={handleStartScan}
              className={`w-full min-h-[50px] rounded-2xl px-5 text-sm font-semibold flex items-center justify-center gap-2.5 transition-transform active:scale-[0.98] ${palette.accentBg} ${palette.accentBgHover} ${palette.accentOnBg}`}
            >
              <Radar className="h-5 w-5" />
              <span>Bắt đầu quét IP</span>
            </button>
          ) : (
            <div className="space-y-3">
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-2">
                {progress.phaseLabel && (
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                    {progress.phaseLabel}
                  </div>
                )}
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200 flex items-center gap-2 truncate">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                    <span className="truncate">Đang dò {progress.currentIp}</span>
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-50 shrink-0">
                    {progress.scanned}/{progress.total} ({progressPct}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${palette.accentBg}`}
                    style={{width: `${progressPct}%`}}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleStopScan}
                className="w-full min-h-[48px] rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
              >
                <Square className="h-4 w-4 fill-current" />
                <span>Dừng quét</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Right Column: Discovered Hosts List & Export */}
      <section className="lg:col-span-7 space-y-4">
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 space-y-4">
          {/* Header & Export Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                Thiết bị tìm thấy
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                {hosts.length} IP hoạt động
                {avgRtt !== null ? ` · TB ${avgRtt} ms` : ''}
                {lastDurationMs !== null
                  ? ` · ${(lastDurationMs / 1000).toFixed(1)}s`
                  : ''}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={hosts.length === 0}
                onClick={() => handleExport('csv')}
                className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>CSV</span>
              </button>
              <button
                type="button"
                disabled={hosts.length === 0}
                onClick={() => handleExport('json')}
                className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>JSON</span>
              </button>
            </div>
          </div>

          {notice && (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
              {notice}
            </div>
          )}

          {/* Search, Filter & Sort Toolbar */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm IP, tên thiết bị, cổng, hãng..."
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
              />
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950">
                {(
                  [
                    {id: 'all', label: 'Tất cả'},
                    {id: 'online', label: 'Cổng mở'},
                    {id: 'saved', label: 'Đã lưu'},
                  ] as {id: HostFilter; label: string}[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`min-h-[36px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                      filter === tab.id
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  setSortBy((prev) =>
                    prev === 'ip' ? 'rtt' : prev === 'rtt' ? 'ports' : 'ip',
                  )
                }
                aria-label="Đổi thứ tự sắp xếp"
                className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <ArrowUpDown className="h-3.5 w-3.5" />
                <span>
                  {sortBy === 'ip'
                    ? 'IP'
                    : sortBy === 'rtt'
                      ? 'Độ trễ'
                      : 'Cổng'}
                </span>
              </button>
            </div>
          </div>

          {/* Host Rows */}
          {filteredHosts.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-2.5">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                <Radar className="h-6 w-6" />
              </div>
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                {isScanning
                  ? 'Đang gửi gói thăm dò trên dải IP...'
                  : hasScannedOnce
                    ? 'Không phát hiện thiết bị nào khớp bộ lọc'
                    : 'Sẵn sàng quét mạng Wi-Fi nội bộ'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                {hasScannedOnce
                  ? 'Trên Android 16 Chrome, trình duyệt chỉ cho phép dò các thiết bị có cổng HTTPS (như Router, NAS, máy chủ nội bộ) trừ khi dùng Local Bridge.'
                  : 'Nhấn "Bắt đầu quét IP" để dò các thiết bị đang hoạt động trên cùng mạng Wi-Fi với điện thoại.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredHosts.map((host) => {
                const saved = savedDevices[host.ip];
                const cat = getCategoryMeta(
                  saved?.category || (host.isGateway ? 'router' : 'unknown'),
                );
                const Icon = cat.icon;
                const displayName =
                  saved?.customName ||
                  host.hostname ||
                  (host.isGateway
                    ? 'Router / Cổng mặc định'
                    : host.isSelf
                      ? 'Điện thoại này'
                      : 'Thiết bị mạng');

                return (
                  <button
                    key={host.ip}
                    type="button"
                    onClick={() => setSelectedHost(host)}
                    className="w-full min-h-[64px] py-3 px-2 -mx-2 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors flex items-center justify-between gap-3 text-left"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 ${
                          host.status === 'online'
                            ? `${palette.accentSoftBg} ${palette.accentText}`
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-slate-50 truncate">
                            {host.ip}
                          </span>
                          {saved && (
                            <Bookmark
                              className={`h-3.5 w-3.5 shrink-0 ${palette.accentText}`}
                            />
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          <span className="text-slate-700 dark:text-slate-300 font-medium">
                            {displayName}
                          </span>
                          {host.openPorts.length > 0 && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span className="font-mono tabular-nums">
                                Cổng {host.openPorts.join(', ')}
                              </span>
                            </>
                          )}
                          {(host.vendor || saved?.vendor) && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>{host.vendor || saved?.vendor}</span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <div className="text-xs font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                          {host.rttMs} ms
                        </div>
                        <div
                          className={`text-[11px] font-medium ${
                            host.status === 'online'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {host.status === 'online' ? 'Mở' : 'Phản hồi'}
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Scan History */}
        {scanHistory.length > 0 && (
          <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-50">
              <History className="h-4 w-4 text-slate-500" />
              <h2>Lịch sử quét gần đây</h2>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {scanHistory.slice(0, 5).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSubnetPrefix(item.subnet);
                    setHosts(item.hosts);
                    setLastDurationMs(item.durationMs);
                    setHasScannedOnce(true);
                  }}
                  className="w-full min-h-[48px] py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-xl px-2 -mx-2 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                      {item.rangeLabel}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {new Date(item.startedAt).toLocaleTimeString('vi-VN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      · {item.method === 'local-bridge' ? 'Bridge' : 'Web'} ·{' '}
                      {(item.durationMs / 1000).toFixed(1)}s
                    </div>
                  </div>
                  <span className="text-xs font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300 shrink-0">
                    {item.foundCount} thiết bị
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      <HostDetailSheet
        host={selectedHost}
        savedDevice={selectedHost ? savedDevices[selectedHost.ip] : undefined}
        palette={palette}
        onClose={() => setSelectedHost(null)}
        onSaveDevice={onSaveDevice}
        onRemoveSavedDevice={onRemoveSavedDevice}
        onInspectTools={onInspectTools}
      />
    </div>
  );
};
