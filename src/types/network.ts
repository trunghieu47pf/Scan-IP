export type ActiveTab = 'scanner' | 'tools' | 'saved' | 'settings';

export type ThemeId = 'cyan' | 'cobalt' | 'emerald' | 'amber';

export type DeviceCategory =
  | 'router'
  | 'phone'
  | 'laptop'
  | 'server'
  | 'camera'
  | 'tv'
  | 'printer'
  | 'iot'
  | 'unknown';

export type ScanMethod = 'web-probe' | 'local-bridge';

export interface DiscoveredHost {
  ip: string;
  octet: number;
  status: 'online' | 'responsive';
  rttMs: number;
  openPorts: number[];
  mac?: string;
  vendor?: string;
  hostname?: string;
  detectedAt: number;
  probeNote: string;
  isGateway?: boolean;
  isSelf?: boolean;
}

export interface SavedDevice {
  ip: string;
  customName: string;
  category: DeviceCategory;
  mac?: string;
  vendor?: string;
  notes?: string;
  lastSeenAt?: number;
  lastRttMs?: number;
  openPorts?: number[];
}

export interface ScanHistoryItem {
  id: string;
  subnet: string;
  rangeLabel: string;
  startedAt: number;
  durationMs: number;
  totalScanned: number;
  foundCount: number;
  method: ScanMethod;
  hosts: DiscoveredHost[];
}

export interface WifiConnectionInfo {
  online: boolean;
  type: string;
  effectiveType?: string;
  downlinkMbps?: number;
  rttMs?: number;
  saveData?: boolean;
  localIp: string | null;
  mdnsHost: string | null;
  suggestedSubnet: string;
}

export interface AppSettings {
  darkMode: boolean;
  themeId: ThemeId;
  timeoutMs: number;
  concurrency: number;
  vibrationEnabled: boolean;
  wakeLockEnabled: boolean;
  probePorts: number[];
  bridgeUrl: string;
  scanMethod: ScanMethod;
}

export interface PortScanResult {
  port: number;
  service: string;
  status: 'open' | 'responsive' | 'closed';
  rttMs: number;
  note: string;
}

export interface PingSample {
  seq: number;
  timestamp: number;
  rttMs: number | null;
  status: 'ok' | 'timeout' | 'blocked';
}
