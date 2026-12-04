import {
  DiscoveredHost,
  PingSample,
  PortScanResult,
  ScanMethod,
  WifiConnectionInfo,
} from '../types/network';
import {lookupOuiVendor} from './ouiLookup';

export const COMMON_PORTS: {port: number; service: string; tls?: boolean}[] = [
  {port: 80, service: 'HTTP Web'},
  {port: 443, service: 'HTTPS / TLS', tls: true},
  {port: 8080, service: 'HTTP Proxy / Alt'},
  {port: 8443, service: 'HTTPS Alt / Router', tls: true},
  {port: 22, service: 'SSH'},
  {port: 21, service: 'FTP'},
  {port: 53, service: 'DNS'},
  {port: 445, service: 'SMB / File Share'},
  {port: 554, service: 'RTSP Camera'},
  {port: 631, service: 'IPP Máy in'},
  {port: 3000, service: 'Web App / Dev'},
  {port: 3389, service: 'RDP Remote'},
  {port: 5000, service: 'Synology / Flask'},
  {port: 5001, service: 'Synology HTTPS', tls: true},
  {port: 8000, service: 'Media / Camera'},
  {port: 8006, service: 'Proxmox VE', tls: true},
  {port: 9000, service: 'Portainer / NAS'},
  {port: 9100, service: 'Máy in RAW'},
];

const TLS_PORTS = new Set([443, 8443, 5001, 8006, 9443]);

export function getServiceName(port: number): string {
  const found = COMMON_PORTS.find((p) => p.port === port);
  return found ? found.service : `Cổng ${port}`;
}

export function triggerHaptic(
  pattern: number | number[],
  enabled: boolean,
): void {
  if (!enabled || typeof navigator === 'undefined' || !navigator.vibrate) {
    return;
  }
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignore vibration errors on unsupported browsers
  }
}

export function isValidSubnetPrefix(prefix: string): boolean {
  const parts = prefix.trim().split('.');
  if (parts.length !== 3) return false;
  return parts.every((p) => {
    if (!/^\d{1,3}$/.test(p)) return false;
    const n = Number(p);
    return n >= 0 && n <= 255;
  });
}

export function isValidIpv4(ip: string): boolean {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return false;
  return parts.every((p) => {
    if (!/^\d{1,3}$/.test(p)) return false;
    const n = Number(p);
    return n >= 0 && n <= 255;
  });
}

export function ipToNumber(ip: string): number {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return 0;
  return (
    ((parts[0] << 24) >>> 0) +
    ((parts[1] << 16) >>> 0) +
    ((parts[2] << 8) >>> 0) +
    (parts[3] >>> 0)
  );
}

export function numberToIp(num: number): string {
  return [
    (num >>> 24) & 255,
    (num >>> 16) & 255,
    (num >>> 8) & 255,
    num & 255,
  ].join('.');
}

export function calculateSubnetCidr(ip: string, cidr: number) {
  if (!isValidIpv4(ip) || cidr < 1 || cidr > 32) {
    return null;
  }
  const ipNum = ipToNumber(ip);
  const maskNum = cidr === 0 ? 0 : (~0 << (32 - cidr)) >>> 0;
  const wildcardNum = (~maskNum) >>> 0;
  const networkNum = (ipNum & maskNum) >>> 0;
  const broadcastNum = (networkNum | wildcardNum) >>> 0;
  const totalAddresses = Math.pow(2, 32 - cidr);
  const usableHosts = cidr >= 31 ? (cidr === 32 ? 1 : 2) : totalAddresses - 2;
  const firstUsable = cidr >= 31 ? networkNum : (networkNum + 1) >>> 0;
  const lastUsable = cidr >= 31 ? broadcastNum : (broadcastNum - 1) >>> 0;

  const firstOctet = (ipNum >>> 24) & 255;
  const secondOctet = (ipNum >>> 16) & 255;
  const isPrivate =
    firstOctet === 10 ||
    (firstOctet === 172 && secondOctet >= 16 && secondOctet <= 31) ||
    (firstOctet === 192 && secondOctet === 168);

  return {
    networkAddress: numberToIp(networkNum),
    broadcastAddress: numberToIp(broadcastNum),
    subnetMask: numberToIp(maskNum),
    wildcardMask: numberToIp(wildcardNum),
    firstHost: numberToIp(firstUsable),
    lastHost: numberToIp(lastUsable),
    totalAddresses,
    usableHosts,
    isPrivate,
  };
}

export function sortHostsByIp(hosts: DiscoveredHost[]): DiscoveredHost[] {
  return [...hosts].sort((a, b) => ipToNumber(a.ip) - ipToNumber(b.ip));
}

interface NavigatorConnectionLike {
  type?: string;
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
  saveData?: boolean;
}

export async function detectWifiEnvironment(): Promise<WifiConnectionInfo> {
  const nav = navigator as unknown as {
    connection?: NavigatorConnectionLike;
    mozConnection?: NavigatorConnectionLike;
    webkitConnection?: NavigatorConnectionLike;
  };
  const conn = nav.connection || nav.mozConnection || nav.webkitConnection;

  let localIp: string | null = null;
  let mdnsHost: string | null = null;

  if (typeof RTCPeerConnection !== 'undefined') {
    try {
      const pc = new RTCPeerConnection({iceServers: []});
      pc.createDataChannel('scaner-ip-probe');

      const discovered = await new Promise<{
        ip: string | null;
        mdns: string | null;
      }>((resolve) => {
        let foundIp: string | null = null;
        let foundMdns: string | null = null;
        let settled = false;

        const finish = () => {
          if (settled) return;
          settled = true;
          resolve({ip: foundIp, mdns: foundMdns});
        };

        const timeout = window.setTimeout(finish, 1100);

        pc.onicecandidate = (event) => {
          if (!event.candidate) {
            window.clearTimeout(timeout);
            finish();
            return;
          }
          const cand = event.candidate.candidate;
          const ipv4Match = cand.match(
            /\b(192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})\b/,
          );
          if (ipv4Match && !foundIp) {
            foundIp = ipv4Match[1];
          }
          const mdnsMatch = cand.match(/\b([a-zA-Z0-9-]+\.local)\b/);
          if (mdnsMatch && !foundMdns) {
            foundMdns = mdnsMatch[1];
          }
        };

        pc.createOffer()
          .then((offer) => pc.setLocalDescription(offer))
          .catch(() => {
            window.clearTimeout(timeout);
            finish();
          });
      });

      localIp = discovered.ip;
      mdnsHost = discovered.mdns;
      pc.close();
    } catch {
      // WebRTC restricted or unavailable
    }
  }

  let suggestedSubnet = '192.168.1';
  if (localIp) {
    const parts = localIp.split('.');
    if (parts.length === 4) {
      suggestedSubnet = `${parts[0]}.${parts[1]}.${parts[2]}`;
    }
  }

  return {
    online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    type: conn?.type || 'unknown',
    effectiveType: conn?.effectiveType,
    downlinkMbps: typeof conn?.downlink === 'number' ? conn.downlink : undefined,
    rttMs: typeof conn?.rtt === 'number' ? conn.rtt : undefined,
    saveData: conn?.saveData,
    localIp,
    mdnsHost,
    suggestedSubnet,
  };
}

interface ProbeOutcome {
  reachable: boolean;
  status: 'online' | 'responsive' | 'unreachable';
  rttMs: number;
  note: string;
  instantBlocked: boolean;
}

function getProbeUrlsForPort(ip: string, port: number): string[] {
  const isHttpsPage =
    typeof window !== 'undefined' && window.location.protocol === 'https:';
  const useTls = TLS_PORTS.has(port);

  if (useTls) {
    return [`https://${ip}:${port}/`];
  }
  if (isHttpsPage) {
    // From an HTTPS page, Chrome blocks http:// subresources to private IPs as Mixed Content unless localhost.
    // We still attempt https on common ports when configured, or http on local HTTP origins.
    return [];
  }
  return [`http://${ip}:${port}/`];
}

export async function probeSinglePort(
  ip: string,
  port: number,
  timeoutMs: number,
  outerSignal?: AbortSignal,
): Promise<ProbeOutcome> {
  const isHttpsPage =
    typeof window !== 'undefined' && window.location.protocol === 'https:';
  const urls = getProbeUrlsForPort(ip, port);

  if (urls.length === 0) {
    return {
      reachable: false,
      status: 'unreachable',
      rttMs: 0,
      note: isHttpsPage
        ? 'Trình duyệt HTTPS chặn HTTP nội bộ (Mixed Content)'
        : 'Không thể thăm dò cổng',
      instantBlocked: true,
    };
  }

  const targetUrl = urls[0];
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  const onOuterAbort = () => controller.abort();
  if (outerSignal) {
    if (outerSignal.aborted) {
      window.clearTimeout(timer);
      return {
        reachable: false,
        status: 'unreachable',
        rttMs: 0,
        note: 'Đã hủy',
        instantBlocked: false,
      };
    }
    outerSignal.addEventListener('abort', onOuterAbort, {once: true});
  }

  const start = performance.now();
  try {
    await fetch(targetUrl, {
      mode: 'no-cors',
      cache: 'no-store',
      signal: controller.signal,
    });
    const rttMs = Math.max(1, Math.round(performance.now() - start));
    window.clearTimeout(timer);
    if (outerSignal) outerSignal.removeEventListener('abort', onOuterAbort);
    return {
      reachable: true,
      status: 'online',
      rttMs,
      note: `Phản hồi Web/TLS trên cổng ${port}`,
      instantBlocked: false,
    };
  } catch (err) {
    const rttMs = Math.max(1, Math.round(performance.now() - start));
    window.clearTimeout(timer);
    if (outerSignal) outerSignal.removeEventListener('abort', onOuterAbort);

    if (err instanceof DOMException && err.name === 'AbortError') {
      return {
        reachable: false,
        status: 'unreachable',
        rttMs,
        note: 'Hết thời gian chờ',
        instantBlocked: false,
      };
    }

    // Check if Chrome Private Network Access / Mixed Content blocked synchronously (< 4ms)
    if (rttMs < 4) {
      return {
        reachable: false,
        status: 'unreachable',
        rttMs,
        note: 'Bị chính sách bảo mật trình duyệt chặn tức thì',
        instantBlocked: true,
      };
    }

    // Genuine network round-trip occurred before connection/TLS error (e.g. self-signed cert or fast TCP RST)
    if (rttMs < Math.min(timeoutMs - 60, 420)) {
      return {
        reachable: true,
        status: 'responsive',
        rttMs,
        note: TLS_PORTS.has(port)
          ? `Phản hồi TLS/TCP cổng ${port} (chứng chỉ tự ký hoặc từ chối)`
          : `Phản hồi TCP nhanh trên cổng ${port}`,
        instantBlocked: false,
      };
    }

    return {
      reachable: false,
      status: 'unreachable',
      rttMs,
      note: 'Không phản hồi',
      instantBlocked: false,
    };
  }
}

export interface ScanCallbacks {
  onProgress: (scanned: number, total: number, currentIp: string) => void;
  onHostFound: (host: DiscoveredHost) => void;
  onSandboxNotice: (message: string) => void;
}

export interface ScanConfig {
  subnetPrefix: string;
  startOctet: number;
  endOctet: number;
  ports: number[];
  timeoutMs: number;
  concurrency: number;
  method: ScanMethod;
  bridgeUrl: string;
  localIp: string | null;
}

export async function runNetworkScan(
  config: ScanConfig,
  callbacks: ScanCallbacks,
  signal: AbortSignal,
): Promise<{
  hosts: DiscoveredHost[];
  totalScanned: number;
  durationMs: number;
  sandboxBlocked: boolean;
}> {
  const started = performance.now();

  if (config.method === 'local-bridge') {
    const cleanUrl = config.bridgeUrl.replace(/\/+$/, '');
    const url = `${cleanUrl}/scan?subnet=${encodeURIComponent(config.subnetPrefix)}&start=${config.startOctet}&end=${config.endOctet}`;
    const res = await fetch(url, {signal});
    if (!res.ok) {
      throw new Error(`Local Bridge trả về lỗi HTTP ${res.status}`);
    }
    const payload = (await res.json()) as {
      hosts?: Array<{
        ip: string;
        rttMs?: number;
        openPorts?: number[];
        mac?: string;
        hostname?: string;
      }>;
    };
    const total = config.endOctet - config.startOctet + 1;
    const mapped: DiscoveredHost[] = (payload.hosts || []).map((item) => {
      const octet = Number(item.ip.split('.')[3] || 0);
      const oui = item.mac ? lookupOuiVendor(item.mac) : null;
      return {
        ip: item.ip,
        octet,
        status: 'online',
        rttMs: typeof item.rttMs === 'number' ? item.rttMs : 12,
        openPorts: Array.isArray(item.openPorts) ? item.openPorts : [],
        mac: oui?.normalized || item.mac,
        vendor: oui?.vendor || undefined,
        hostname: item.hostname,
        detectedAt: Date.now(),
        probeNote: 'Phát hiện qua ARP/ICMP Local Bridge',
        isGateway: octet === 1,
        isSelf: config.localIp === item.ip,
      };
    });
    mapped.forEach((h) => callbacks.onHostFound(h));
    callbacks.onProgress(total, total, `${config.subnetPrefix}.${config.endOctet}`);
    return {
      hosts: sortHostsByIp(mapped),
      totalScanned: total,
      durationMs: Math.round(performance.now() - started),
      sandboxBlocked: false,
    };
  }

  // Web-Probe client-side scanning directly from Android 16 browser
  const octets: number[] = [];
  for (let i = config.startOctet; i <= config.endOctet; i++) {
    octets.push(i);
  }
  const total = octets.length;
  const discovered: DiscoveredHost[] = [];
  let scannedCount = 0;
  let instantBlockedCount = 0;
  let notifiedSandbox = false;

  const activePorts =
    config.ports.length > 0 ? config.ports : [443, 8443, 80, 8080];
  const isHttpsPage =
    typeof window !== 'undefined' && window.location.protocol === 'https:';
  const usablePorts = isHttpsPage
    ? activePorts.filter((p) => TLS_PORTS.has(p))
    : activePorts;

  const effectivePorts = usablePorts.length > 0 ? usablePorts : [443, 8443];

  if (isHttpsPage && usablePorts.length === 0) {
    callbacks.onSandboxNotice(
      'Trang đang chạy HTTPS nên trình duyệt Android chặn thăm dò HTTP thuần (Mixed Content). Đã tự động chuyển sang dò cổng HTTPS (443, 8443). Để quét ARP/ICMP đầy đủ, dùng Local Bridge.',
    );
  }

  let cursor = 0;
  const workerCount = Math.min(Math.max(1, config.concurrency), total);

  async function worker() {
    while (cursor < octets.length && !signal.aborted) {
      const idx = cursor++;
      const octet = octets[idx];
      const ip = `${config.subnetPrefix}.${octet}`;
      callbacks.onProgress(scannedCount, total, ip);

      const openPorts: number[] = [];
      let bestStatus: 'online' | 'responsive' | 'unreachable' = 'unreachable';
      let bestRtt = 0;
      let bestNote = '';
      let allInstantBlocked = true;

      for (const port of effectivePorts) {
        if (signal.aborted) break;
        const outcome = await probeSinglePort(
          ip,
          port,
          config.timeoutMs,
          signal,
        );
        if (!outcome.instantBlocked) {
          allInstantBlocked = false;
        }
        if (outcome.reachable) {
          if (outcome.status === 'online') {
            openPorts.push(port);
            bestStatus = 'online';
          } else if (bestStatus !== 'online') {
            bestStatus = 'responsive';
          }
          if (bestRtt === 0 || outcome.rttMs < bestRtt) {
            bestRtt = outcome.rttMs;
            bestNote = outcome.note;
          }
        }
      }

      if (allInstantBlocked) {
        instantBlockedCount++;
        if (instantBlockedCount >= 8 && !notifiedSandbox) {
          notifiedSandbox = true;
          callbacks.onSandboxNotice(
            'Chrome trên Android có thể đang chặn kết nối tới mạng riêng (Private Network Access) từ trang HTTPS. Hãy bật Local Bridge nếu muốn quét ARP/MAC toàn mạng.',
          );
        }
      }

      if (bestStatus !== 'unreachable') {
        const host: DiscoveredHost = {
          ip,
          octet,
          status: bestStatus,
          rttMs: bestRtt,
          openPorts,
          detectedAt: Date.now(),
          probeNote: bestNote,
          isGateway: octet === 1,
          isSelf: config.localIp === ip,
        };
        discovered.push(host);
        callbacks.onHostFound(host);
      }

      scannedCount++;
      callbacks.onProgress(scannedCount, total, ip);
    }
  }

  await Promise.all(Array.from({length: workerCount}, () => worker()));

  return {
    hosts: sortHostsByIp(discovered),
    totalScanned: scannedCount,
    durationMs: Math.round(performance.now() - started),
    sandboxBlocked: notifiedSandbox,
  };
}

export const COMMON_LAN_SUBNETS = [
  '192.168.1',
  '192.168.0',
  '192.168.2',
  '192.168.3',
  '192.168.8',
  '192.168.10',
  '192.168.11',
  '192.168.31',
  '192.168.50',
  '192.168.68',
  '192.168.100',
  '192.168.110',
  '10.0.0',
  '10.0.1',
  '172.16.0',
  '172.16.1',
];

export interface MultiSubnetConfig {
  suggestedSubnet?: string;
  startOctet: number;
  endOctet: number;
  ports: number[];
  timeoutMs: number;
  concurrency: number;
  method: ScanMethod;
  bridgeUrl: string;
  localIp: string | null;
  strategy: 'smart' | 'exhaustive';
}

export interface MultiSubnetCallbacks {
  onProgress: (
    scanned: number,
    total: number,
    currentIp: string,
    phaseLabel: string,
  ) => void;
  onHostFound: (host: DiscoveredHost) => void;
  onSandboxNotice: (message: string) => void;
}

export async function runMultiSubnetScan(
  config: MultiSubnetConfig,
  callbacks: MultiSubnetCallbacks,
  signal: AbortSignal,
): Promise<{
  hosts: DiscoveredHost[];
  totalScanned: number;
  durationMs: number;
  scannedSubnets: string[];
}> {
  const started = performance.now();
  const orderedSubnets = Array.from(
    new Set(
      [config.suggestedSubnet, ...COMMON_LAN_SUBNETS].filter(
        (s): s is string => !!s && isValidSubnetPrefix(s),
      ),
    ),
  );

  const perSubnetCount = config.endOctet - config.startOctet + 1;
  const hostMap = new Map<string, DiscoveredHost>();
  let totalScanned = 0;

  const addHost = (host: DiscoveredHost) => {
    hostMap.set(host.ip, host);
    callbacks.onHostFound(host);
  };

  let targetSubnets = orderedSubnets;

  if (config.strategy === 'smart' && config.method === 'web-probe') {
    const gatewayOctets = [1, 254, 2, 100];
    const probePorts =
      typeof window !== 'undefined' && window.location.protocol === 'https:'
        ? [443, 8443]
        : [80, 443, 8080, 8443];

    const totalGateways = orderedSubnets.length * gatewayOctets.length;
    let gwChecked = 0;
    const activeSet = new Set<string>();

    const tasks: Array<{subnet: string; octet: number}> = [];
    for (const subnet of orderedSubnets) {
      for (const octet of gatewayOctets) {
        tasks.push({subnet, octet});
      }
    }

    let cursor = 0;
    const gwWorkers = Math.min(16, tasks.length);
    await Promise.all(
      Array.from({length: gwWorkers}, async () => {
        while (cursor < tasks.length && !signal.aborted) {
          const item = tasks[cursor++];
          const ip = `${item.subnet}.${item.octet}`;
          callbacks.onProgress(
            gwChecked,
            totalGateways,
            ip,
            `Bước 1/2: Dò nhanh gateway (${orderedSubnets.length} dải)`,
          );
          for (const port of probePorts) {
            if (signal.aborted) break;
            const res = await probeSinglePort(
              ip,
              port,
              Math.min(config.timeoutMs, 750),
              signal,
            );
            if (res.reachable) {
              activeSet.add(item.subnet);
              addHost({
                ip,
                octet: item.octet,
                status: res.status === 'online' ? 'online' : 'responsive',
                rttMs: res.rttMs,
                openPorts: res.status === 'online' ? [port] : [],
                detectedAt: Date.now(),
                probeNote: res.note,
                isGateway: item.octet === 1,
                isSelf: config.localIp === ip,
              });
              break;
            }
          }
          gwChecked++;
          totalScanned++;
        }
      }),
    );

    if (signal.aborted) {
      return {
        hosts: sortHostsByIp(Array.from(hostMap.values())),
        totalScanned,
        durationMs: Math.round(performance.now() - started),
        scannedSubnets: Array.from(activeSet),
      };
    }

    if (activeSet.size > 0) {
      targetSubnets = orderedSubnets.filter((s) => activeSet.has(s));
      callbacks.onSandboxNotice(
        `Đã phát hiện ${targetSubnets.length} dải đang hoạt động (${targetSubnets.map((s) => `${s}.x`).join(', ')}). Đang quét chi tiết...`,
      );
    } else {
      targetSubnets = orderedSubnets.slice(0, 3);
      callbacks.onSandboxNotice(
        `Không thấy gateway phản hồi HTTPS ở bước dò nhanh; tự động quét 3 dải phổ biến nhất (${targetSubnets.map((s) => `${s}.x`).join(', ')}). Bạn có thể chọn "Quét tuần tự 16 dải" nếu cần rà toàn bộ.`,
      );
    }
  }

  const grandTotal = targetSubnets.length * perSubnetCount;
  let completedBeforeCurrent = 0;

  for (let i = 0; i < targetSubnets.length; i++) {
    if (signal.aborted) break;
    const subnet = targetSubnets[i];
    const phaseLabel = `Dải ${i + 1}/${targetSubnets.length}: ${subnet}.x`;

    const res = await runNetworkScan(
      {
        subnetPrefix: subnet,
        startOctet: config.startOctet,
        endOctet: config.endOctet,
        ports: config.ports,
        timeoutMs: config.timeoutMs,
        concurrency: config.concurrency,
        method: config.method,
        bridgeUrl: config.bridgeUrl,
        localIp: config.localIp,
      },
      {
        onProgress: (scanned, _total, currentIp) => {
          callbacks.onProgress(
            completedBeforeCurrent + scanned,
            grandTotal,
            currentIp,
            phaseLabel,
          );
        },
        onHostFound: addHost,
        onSandboxNotice: callbacks.onSandboxNotice,
      },
      signal,
    );

    totalScanned += res.totalScanned;
    completedBeforeCurrent += perSubnetCount;
  }

  return {
    hosts: sortHostsByIp(Array.from(hostMap.values())),
    totalScanned,
    durationMs: Math.round(performance.now() - started),
    scannedSubnets: targetSubnets,
  };
}

export async function scanTargetPorts(
  ip: string,
  ports: number[],
  timeoutMs: number,
  signal: AbortSignal,
  onPortDone?: (result: PortScanResult) => void,
): Promise<PortScanResult[]> {
  const results: PortScanResult[] = [];
  for (const port of ports) {
    if (signal.aborted) break;
    const outcome = await probeSinglePort(ip, port, timeoutMs, signal);
    const result: PortScanResult = {
      port,
      service: getServiceName(port),
      status:
        outcome.status === 'online'
          ? 'open'
          : outcome.status === 'responsive'
            ? 'responsive'
            : 'closed',
      rttMs: outcome.rttMs,
      note: outcome.note,
    };
    results.push(result);
    onPortDone?.(result);
  }
  return results;
}

export async function pingHostOnce(
  ip: string,
  port: number,
  timeoutMs: number,
  seq: number,
  signal?: AbortSignal,
): Promise<PingSample> {
  const outcome = await probeSinglePort(ip, port, timeoutMs, signal);
  if (outcome.instantBlocked) {
    return {
      seq,
      timestamp: Date.now(),
      rttMs: null,
      status: 'blocked',
    };
  }
  if (outcome.reachable) {
    return {
      seq,
      timestamp: Date.now(),
      rttMs: outcome.rttMs,
      status: 'ok',
    };
  }
  return {
    seq,
    timestamp: Date.now(),
    rttMs: null,
    status: 'timeout',
  };
}

export const LOCAL_BRIDGE_SCRIPT = `// Scaner IP Local Bridge (chạy trên Termux Android 16 hoặc PC cùng Wi-Fi)
// Cách chạy: node bridge.mjs
import http from 'node:http';
import net from 'node:net';
import {exec} from 'node:child_process';
import {promisify} from 'node:util';

const execAsync = promisify(exec);
const PORT = 8765;

function tcpProbe(ip, port, timeout = 350) {
  return new Promise((resolve) => {
    const start = Date.now();
    const socket = new net.Socket();
    socket.setTimeout(timeout);
    socket.once('connect', () => {
      socket.destroy();
      resolve({open: true, rttMs: Math.max(1, Date.now() - start)});
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve({open: false, rttMs: timeout});
    });
    socket.once('error', (err) => {
      socket.destroy();
      const refused = err && err.code === 'ECONNREFUSED';
      resolve({open: false, refused, rttMs: Math.max(1, Date.now() - start)});
    });
    socket.connect(port, ip);
  });
}

async function readArpTable() {
  const map = new Map();
  try {
    const {stdout} = await execAsync('ip neigh show 2>/dev/null || arp -a');
    for (const line of stdout.split('\\n')) {
      const ipMatch = line.match(/(\\d+\\.\\d+\\.\\d+\\.\\d+)/);
      const macMatch = line.match(/([0-9a-fA-F]{2}[:-]){5}[0-9a-fA-F]{2}/);
      if (ipMatch && macMatch) {
        map.set(ipMatch[1], macMatch[0].replace(/-/g, ':').toUpperCase());
      }
    }
  } catch {}
  return map;
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  const url = new URL(req.url || '/', 'http://localhost');
  if (url.pathname === '/health') {
    res.end(JSON.stringify({ok: true, service: 'scaner-ip-bridge'}));
    return;
  }

  if (url.pathname === '/scan') {
    const subnet = url.searchParams.get('subnet') || '192.168.1';
    const start = Math.max(1, Number(url.searchParams.get('start') || 1));
    const end = Math.min(254, Number(url.searchParams.get('end') || 254));
    const checkPorts = [80, 443, 22, 8080, 445, 554];
    const hosts = [];

    const ips = [];
    for (let i = start; i <= end; i++) ips.push(\`\${subnet}.\${i}\`);

    await Promise.all(ips.map(async (ip) => {
      const openPorts = [];
      let alive = false;
      let bestRtt = 999;
      for (const p of checkPorts) {
        const r = await tcpProbe(ip, p, 300);
        if (r.open || r.refused) {
          alive = true;
          if (r.rttMs < bestRtt) bestRtt = r.rttMs;
          if (r.open) openPorts.push(p);
        }
      }
      if (alive) hosts.push({ip, rttMs: bestRtt, openPorts});
    }));

    const arp = await readArpTable();
    for (const [ip, mac] of arp.entries()) {
      if (!ip.startsWith(subnet + '.')) continue;
      const existing = hosts.find((h) => h.ip === ip);
      if (existing) existing.mac = mac;
      else hosts.push({ip, rttMs: 15, openPorts: [], mac});
    }

    res.end(JSON.stringify({hosts}));
    return;
  }

  res.writeHead(404);
  res.end(JSON.stringify({error: 'Not found'}));
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('Scaner IP Bridge đang chạy tại http://127.0.0.1:' + PORT);
});
`;
