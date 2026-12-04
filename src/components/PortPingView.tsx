import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Activity,
  Calculator,
  Play,
  ShieldCheck,
  Square,
} from 'lucide-react';
import {
  AppSettings,
  PingSample,
  PortScanResult,
  SavedDevice,
} from '../types/network';
import {
  COMMON_PORTS,
  calculateSubnetCidr,
  isValidIpv4,
  pingHostOnce,
  scanTargetPorts,
  triggerHaptic,
} from '../utils/networkScanner';
import {ThemePalette} from '../utils/themes';

interface PortPingViewProps {
  initialIp: string;
  suggestedSubnet: string;
  settings: AppSettings;
  palette: ThemePalette;
  savedDevices: Record<string, SavedDevice>;
}

type ToolSubTab = 'ports' | 'ping' | 'cidr';

const PORT_PROFILES: {id: string; label: string; ports: number[]}[] = [
  {id: 'web', label: 'Web & Router', ports: [80, 443, 8080, 8443]},
  {
    id: 'nas',
    label: 'NAS & Server',
    ports: [22, 443, 445, 3000, 5000, 5001, 8006, 9000],
  },
  {
    id: 'all',
    label: 'Đầy đủ (18 cổng)',
    ports: COMMON_PORTS.map((p) => p.port),
  },
];

export const PortPingView: React.FC<PortPingViewProps> = ({
  initialIp,
  suggestedSubnet,
  settings,
  palette,
  savedDevices,
}) => {
  const [subTab, setSubTab] = useState<ToolSubTab>('ports');
  const [targetIp, setTargetIp] = useState(
    () => initialIp || `${suggestedSubnet}.1`,
  );

  // Port scan state
  const [portProfile, setPortProfile] = useState('web');
  const [customPortsText, setCustomPortsText] = useState('443, 8443, 5001, 8006');
  const [portScanning, setPortScanning] = useState(false);
  const [portResults, setPortResults] = useState<PortScanResult[]>([]);
  const [portError, setPortError] = useState<string | null>(null);
  const portAbortRef = useRef<AbortController | null>(null);

  // Continuous Ping state
  const [pingPort, setPingPort] = useState(443);
  const [pingRunning, setPingRunning] = useState(false);
  const [pingSamples, setPingSamples] = useState<PingSample[]>([]);
  const pingIntervalRef = useRef<number | null>(null);
  const pingSeqRef = useRef(0);

  // CIDR Calculator state
  const [cidrIp, setCidrIp] = useState(`${suggestedSubnet}.1`);
  const [cidrMask, setCidrMask] = useState(24);

  useEffect(() => {
    if (initialIp) {
      setTargetIp(initialIp);
      setCidrIp(initialIp);
    }
  }, [initialIp]);

  useEffect(() => {
    return () => {
      portAbortRef.current?.abort();
      if (pingIntervalRef.current !== null) {
        window.clearInterval(pingIntervalRef.current);
      }
    };
  }, []);

  const quickIpOptions = useMemo(() => {
    const list: {ip: string; label: string}[] = [
      {ip: `${suggestedSubnet}.1`, label: 'Gateway .1'},
    ];
    Object.values(savedDevices)
      .slice(0, 4)
      .forEach((d) => {
        if (!list.some((x) => x.ip === d.ip)) {
          list.push({ip: d.ip, label: d.customName});
        }
      });
    return list;
  }, [suggestedSubnet, savedDevices]);

  const handleRunPortScan = async () => {
    const cleanIp = targetIp.trim();
    if (!isValidIpv4(cleanIp)) {
      setPortError('Địa chỉ IPv4 không hợp lệ (ví dụ: 192.168.1.1).');
      return;
    }

    let portsToScan: number[] = [];
    if (portProfile === 'custom') {
      portsToScan = customPortsText
        .split(/[,\s]+/)
        .map((n) => Number(n.trim()))
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= 65535);
      if (portsToScan.length === 0) {
        setPortError('Nhập ít nhất 1 số cổng hợp lệ (1–65535).');
        return;
      }
    } else {
      portsToScan =
        PORT_PROFILES.find((p) => p.id === portProfile)?.ports || [443, 8443];
    }

    setPortError(null);
    setPortResults([]);
    const controller = new AbortController();
    portAbortRef.current = controller;
    setPortScanning(true);
    triggerHaptic(14, settings.vibrationEnabled);

    try {
      await scanTargetPorts(
        cleanIp,
        portsToScan,
        settings.timeoutMs,
        controller.signal,
        (res) => {
          setPortResults((prev) => [...prev, res]);
        },
      );
    } finally {
      setPortScanning(false);
      portAbortRef.current = null;
    }
  };

  const handleStopPortScan = () => {
    portAbortRef.current?.abort();
    setPortScanning(false);
  };

  const handleStartPing = () => {
    const cleanIp = targetIp.trim();
    if (!isValidIpv4(cleanIp)) return;

    setPingSamples([]);
    pingSeqRef.current = 0;
    setPingRunning(true);
    triggerHaptic(14, settings.vibrationEnabled);

    const runOne = async () => {
      const seq = ++pingSeqRef.current;
      const sample = await pingHostOnce(
        cleanIp,
        pingPort,
        settings.timeoutMs,
        seq,
      );
      setPingSamples((prev) => [...prev.slice(-29), sample]);
    };

    runOne();
    pingIntervalRef.current = window.setInterval(runOne, 1100);
  };

  const handleStopPing = () => {
    if (pingIntervalRef.current !== null) {
      window.clearInterval(pingIntervalRef.current);
      pingIntervalRef.current = null;
    }
    setPingRunning(false);
  };

  const pingStats = useMemo(() => {
    const valid = pingSamples
      .map((s) => s.rttMs)
      .filter((v): v is number => v !== null);
    const total = pingSamples.length;
    const lost = total - valid.length;
    if (valid.length === 0) {
      return {
        min: null,
        avg: null,
        max: null,
        lossPct: total > 0 ? Math.round((lost / total) * 100) : 0,
      };
    }
    const min = Math.min(...valid);
    const max = Math.max(...valid);
    const avg = Math.round(valid.reduce((a, b) => a + b, 0) / valid.length);
    return {
      min,
      avg,
      max,
      lossPct: Math.round((lost / total) * 100),
    };
  }, [pingSamples]);

  const cidrResult = useMemo(
    () => calculateSubnetCidr(cidrIp.trim(), cidrMask),
    [cidrIp, cidrMask],
  );

  return (
    <div className="space-y-6">
      {/* Sub-tool Segmented Switch */}
      <div className="max-w-xl mx-auto grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        {(
          [
            {id: 'ports', label: 'Quét cổng', icon: ShieldCheck},
            {id: 'ping', label: 'Ping RTT', icon: Activity},
            {id: 'cidr', label: 'Tính CIDR', icon: Calculator},
          ] as {
            id: ToolSubTab;
            label: string;
            icon: React.FC<{className?: string}>;
          }[]
        ).map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                active
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Port Scanner & Ping Target Bar */}
      {subTab !== 'cidr' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 space-y-4">
            <h1 className="text-base font-bold text-slate-900 dark:text-slate-50">
              {subTab === 'ports'
                ? 'Kiểm tra cổng dịch vụ'
                : 'Theo dõi độ trễ Ping RTT'}
            </h1>

            <div>
              <label
                htmlFor="target-ip-input"
                className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5"
              >
                Địa chỉ IP mục tiêu
              </label>
              <input
                id="target-ip-input"
                type="text"
                inputMode="decimal"
                value={targetIp}
                onChange={(e) => setTargetIp(e.target.value)}
                placeholder="192.168.1.1"
                className="w-full min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {quickIpOptions.map((opt) => (
                <button
                  key={opt.ip}
                  type="button"
                  onClick={() => setTargetIp(opt.ip)}
                  className={`min-h-[36px] px-2.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                    targetIp === opt.ip
                      ? `${palette.accentSoftBg} ${palette.accentSoftText} ${palette.accentBorder}`
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {subTab === 'ports' ? (
              <>
                <div>
                  <span className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                    Nhóm cổng kiểm tra
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      ...PORT_PROFILES,
                      {id: 'custom', label: 'Tùy chỉnh', ports: []},
                    ].map((prof) => (
                      <button
                        key={prof.id}
                        type="button"
                        disabled={portScanning}
                        onClick={() => setPortProfile(prof.id)}
                        className={`min-h-[42px] px-3 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                          portProfile === prof.id
                            ? `${palette.accentSoftBg} ${palette.accentSoftText} ${palette.accentBorder}`
                            : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {prof.label}
                      </button>
                    ))}
                  </div>
                </div>

                {portProfile === 'custom' && (
                  <div>
                    <label
                      htmlFor="custom-ports"
                      className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5"
                    >
                      Danh sách cổng (cách nhau bởi dấu phẩy)
                    </label>
                    <input
                      id="custom-ports"
                      type="text"
                      value={customPortsText}
                      onChange={(e) => setCustomPortsText(e.target.value)}
                      placeholder="443, 8443, 5001, 8006"
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                    />
                  </div>
                )}

                {portError && (
                  <p className="text-xs text-rose-600 dark:text-rose-400">
                    {portError}
                  </p>
                )}

                {!portScanning ? (
                  <button
                    type="button"
                    onClick={handleRunPortScan}
                    className={`w-full min-h-[48px] rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 transition-transform active:scale-[0.98] ${palette.accentBg} ${palette.accentBgHover} ${palette.accentOnBg}`}
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Quét cổng ngay</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStopPortScan}
                    className="w-full min-h-[48px] rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold flex items-center justify-center gap-2"
                  >
                    <Square className="h-4 w-4 fill-current" />
                    <span>Dừng kiểm tra</span>
                  </button>
                )}
              </>
            ) : (
              <>
                <div>
                  <span className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                    Cổng đích đo RTT
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[443, 8443, 80, 8080, 5001].map((p) => (
                      <button
                        key={p}
                        type="button"
                        disabled={pingRunning}
                        onClick={() => setPingPort(p)}
                        className={`min-h-[40px] px-3 rounded-xl font-mono text-xs font-medium border transition-colors ${
                          pingPort === p
                            ? `${palette.accentSoftBg} ${palette.accentSoftText} ${palette.accentBorder}`
                            : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        :{p}
                      </button>
                    ))}
                  </div>
                </div>

                {!pingRunning ? (
                  <button
                    type="button"
                    onClick={handleStartPing}
                    className={`w-full min-h-[48px] rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 transition-transform active:scale-[0.98] ${palette.accentBg} ${palette.accentBgHover} ${palette.accentOnBg}`}
                  >
                    <Activity className="h-4 w-4" />
                    <span>Bắt đầu Ping liên tục</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStopPing}
                    className="w-full min-h-[48px] rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold flex items-center justify-center gap-2"
                  >
                    <Square className="h-4 w-4 fill-current" />
                    <span>Dừng Ping</span>
                  </button>
                )}
              </>
            )}
          </div>

          {/* Right Panel Output */}
          <div className="lg:col-span-7 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5">
            {subTab === 'ports' ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                    Kết quả cổng trên{' '}
                    <span className="font-mono tabular-nums">{targetIp}</span>
                  </h2>
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {portResults.filter((r) => r.status !== 'closed').length}/
                    {portResults.length} phản hồi
                  </span>
                </div>

                {portResults.length === 0 ? (
                  <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                    {portScanning
                      ? 'Đang thăm dò tuần tự các cổng...'
                      : 'Chọn nhóm cổng và nhấn "Quét cổng ngay" để kiểm tra dịch vụ đang chạy.'}
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {portResults.map((res) => (
                      <div
                        key={res.port}
                        className="py-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-slate-50">
                              :{res.port}
                            </span>
                            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
                              {res.service}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {res.note}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <div
                            className={`text-xs font-semibold ${
                              res.status === 'open'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : res.status === 'responsive'
                                  ? palette.accentText
                                  : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {res.status === 'open'
                              ? 'Mở'
                              : res.status === 'responsive'
                                ? 'Phản hồi'
                                : 'Đóng / Chặn'}
                          </div>
                          {res.rttMs > 0 && (
                            <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {res.rttMs} ms
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                    Biểu đồ độ trễ tới{' '}
                    <span className="font-mono tabular-nums">
                      {targetIp}:{pingPort}
                    </span>
                  </h2>
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {pingSamples.length} gói
                  </span>
                </div>

                {/* Stats Summary */}
                <div className="grid grid-cols-4 gap-2 rounded-2xl bg-slate-50 dark:bg-slate-950 p-3 border border-slate-200/80 dark:border-slate-800">
                  {[
                    {
                      label: 'Thấp nhất',
                      val: pingStats.min !== null ? `${pingStats.min}ms` : '—',
                    },
                    {
                      label: 'Trung bình',
                      val: pingStats.avg !== null ? `${pingStats.avg}ms` : '—',
                    },
                    {
                      label: 'Cao nhất',
                      val: pingStats.max !== null ? `${pingStats.max}ms` : '—',
                    },
                    {label: 'Mất gói', val: `${pingStats.lossPct}%`},
                  ].map((s) => (
                    <div key={s.label} className="text-center">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {s.label}
                      </div>
                      <div className="text-sm font-mono tabular-nums font-bold text-slate-900 dark:text-slate-50 mt-0.5">
                        {s.val}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Live Bar Chart */}
                <div className="h-40 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 p-3 flex items-end gap-1.5">
                  {pingSamples.length === 0 ? (
                    <div className="w-full h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                      Nhấn "Bắt đầu Ping liên tục" để đo độ ổn định Wi-Fi.
                    </div>
                  ) : (
                    pingSamples.map((sample) => {
                      const maxRef = Math.max(
                        120,
                        ...(pingSamples
                          .map((x) => x.rttMs || 0)
                          .filter(Boolean) as number[]),
                      );
                      const pct =
                        sample.rttMs !== null
                          ? Math.max(10, Math.min(100, (sample.rttMs / maxRef) * 100))
                          : 100;
                      return (
                        <div
                          key={sample.seq}
                          title={
                            sample.rttMs !== null
                              ? `#${sample.seq}: ${sample.rttMs} ms`
                              : `#${sample.seq}: ${sample.status}`
                          }
                          className="flex-1 h-full flex items-end"
                        >
                          <div
                            className={`w-full rounded-t-md transition-all ${
                              sample.status === 'ok'
                                ? palette.accentBg
                                : 'bg-rose-500/50'
                            }`}
                            style={{height: `${pct}%`}}
                          />
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Recent Ping Log */}
                {pingSamples.length > 0 && (
                  <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 text-xs font-mono tabular-nums">
                    {[...pingSamples].reverse().map((s) => (
                      <div
                        key={s.seq}
                        className="py-2 flex items-center justify-between"
                      >
                        <span className="text-slate-500 dark:text-slate-400">
                          Gói #{s.seq}
                        </span>
                        <span
                          className={
                            s.status === 'ok'
                              ? 'font-semibold text-slate-900 dark:text-slate-100'
                              : 'text-rose-500'
                          }
                        >
                          {s.status === 'ok'
                            ? `${s.rttMs} ms`
                            : s.status === 'blocked'
                              ? 'Trình duyệt chặn'
                              : 'Quá thời gian'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* CIDR Calculator */}
      {subTab === 'cidr' && (
        <div className="max-w-3xl mx-auto rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 sm:p-6 space-y-5">
          <div>
            <h1 className="text-base font-bold text-slate-900 dark:text-slate-50">
              Tính toán dải mạng IPv4 / CIDR
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Tính nhanh địa chỉ mạng, Broadcast, Subnet Mask và số lượng thiết bị khả dụng.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-8">
              <label
                htmlFor="cidr-ip"
                className="block text-xs text-slate-500 dark:text-slate-400 mb-1"
              >
                Địa chỉ IPv4
              </label>
              <input
                id="cidr-ip"
                type="text"
                inputMode="decimal"
                value={cidrIp}
                onChange={(e) => setCidrIp(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-4">
              <label
                htmlFor="cidr-prefix"
                className="block text-xs text-slate-500 dark:text-slate-400 mb-1"
              >
                Tiền tố CIDR (/{cidrMask})
              </label>
              <input
                id="cidr-prefix"
                type="number"
                min={8}
                max={32}
                value={cidrMask}
                onChange={(e) =>
                  setCidrMask(
                    Math.max(8, Math.min(32, Number(e.target.value) || 24)),
                  )
                }
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[16, 20, 22, 24, 25, 26, 27, 28, 30].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setCidrMask(m)}
                className={`min-h-[38px] px-3 rounded-xl font-mono text-xs font-medium border transition-colors ${
                  cidrMask === m
                    ? `${palette.accentSoftBg} ${palette.accentSoftText} ${palette.accentBorder}`
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                /{m}
              </button>
            ))}
          </div>

          {cidrResult ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {[
                {label: 'Địa chỉ mạng (Network)', val: cidrResult.networkAddress},
                {label: 'Địa chỉ Broadcast', val: cidrResult.broadcastAddress},
                {label: 'Subnet Mask', val: cidrResult.subnetMask},
                {label: 'Wildcard Mask', val: cidrResult.wildcardMask},
                {label: 'IP đầu tiên sử dụng', val: cidrResult.firstHost},
                {label: 'IP cuối cùng sử dụng', val: cidrResult.lastHost},
                {
                  label: 'Số thiết bị khả dụng',
                  val: `${cidrResult.usableHosts.toLocaleString('vi-VN')} host`,
                },
                {
                  label: 'Phân loại dải IP',
                  val: cidrResult.isPrivate
                    ? 'Mạng nội bộ (RFC 1918)'
                    : 'Địa chỉ công cộng (Public)',
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 px-4 py-3"
                >
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {row.label}
                  </div>
                  <div className="text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-50 mt-0.5">
                    {row.val}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-rose-600 dark:text-rose-400">
              Nhập địa chỉ IPv4 hợp lệ để xem kết quả phân chia mạng con.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
