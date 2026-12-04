import React, {useCallback, useEffect, useState} from 'react';
import {
  Activity,
  Bookmark,
  Moon,
  Radar,
  Settings,
  Sun,
} from 'lucide-react';
import {OfflineBanner} from './components/OfflineBanner';
import {PortPingView} from './components/PortPingView';
import {PWAInstallButton} from './components/PWAInstallButton';
import {SavedDevicesView} from './components/SavedDevicesView';
import {ScannerView} from './components/ScannerView';
import {SettingsView} from './components/SettingsView';
import {usePWAInstall} from './hooks/usePWAInstall';
import {useWakeLock} from './hooks/useWakeLock';
import {
  ActiveTab,
  AppSettings,
  SavedDevice,
  ScanHistoryItem,
  WifiConnectionInfo,
} from './types/network';
import {detectWifiEnvironment, triggerHaptic} from './utils/networkScanner';
import {THEME_PALETTES} from './utils/themes';

const STORAGE_KEYS = {
  SETTINGS: 'scanerip_settings_v1',
  SAVED: 'scanerip_saved_v1',
  HISTORY: 'scanerip_history_v1',
};

const DEFAULT_SETTINGS: AppSettings = {
  darkMode: true,
  themeId: 'cyan',
  timeoutMs: 900,
  concurrency: 16,
  vibrationEnabled: true,
  wakeLockEnabled: true,
  probePorts: [443, 8443, 80, 8080],
  bridgeUrl: 'http://127.0.0.1:8765',
  scanMethod: 'web-probe',
};

function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    return {...DEFAULT_SETTINGS, ...JSON.parse(raw)};
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadSavedDevices(): Record<string, SavedDevice> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SAVED);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function loadScanHistory(): ScanHistoryItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.HISTORY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('scanner');
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [savedDevices, setSavedDevices] =
    useState<Record<string, SavedDevice>>(loadSavedDevices);
  const [scanHistory, setScanHistory] =
    useState<ScanHistoryItem[]>(loadScanHistory);

  const [wifiInfo, setWifiInfo] = useState<WifiConnectionInfo>({
    online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    type: 'unknown',
    localIp: null,
    mdnsHost: null,
    suggestedSubnet: '192.168.1',
  });
  const [refreshingWifi, setRefreshingWifi] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [inspectTargetIp, setInspectTargetIp] = useState('');

  const palette = THEME_PALETTES[settings.themeId] || THEME_PALETTES.cyan;
  const {isInstallable, isInIframe} = usePWAInstall();
  const {isWakeLocked, supported: wakeLockSupported} = useWakeLock(
    settings.wakeLockEnabled && isScanning,
  );

  // Sync dark mode and Android status bar theme-color
  useEffect(() => {
    const root = document.documentElement;
    if (settings.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        settings.darkMode ? '#0b0f14' : '#f4f6f8',
      );
    }
  }, [settings.darkMode]);

  // Persist local storage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    } catch {
      // Ignore quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SAVED, JSON.stringify(savedDevices));
    } catch {
      // Ignore
    }
  }, [savedDevices]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.HISTORY,
        JSON.stringify(scanHistory.slice(0, 12)),
      );
    } catch {
      // Ignore
    }
  }, [scanHistory]);

  const refreshWifiInfo = useCallback(async () => {
    setRefreshingWifi(true);
    try {
      const info = await detectWifiEnvironment();
      setWifiInfo(info);
    } finally {
      setRefreshingWifi(false);
    }
  }, []);

  useEffect(() => {
    refreshWifiInfo();
    const handleOnline = () => refreshWifiInfo();
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOnline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOnline);
    };
  }, [refreshWifiInfo]);

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({...prev, ...patch}));
  }, []);

  const handleSaveDevice = useCallback((device: SavedDevice) => {
    setSavedDevices((prev) => ({...prev, [device.ip]: device}));
  }, []);

  const handleRemoveSavedDevice = useCallback((ip: string) => {
    setSavedDevices((prev) => {
      const copy = {...prev};
      delete copy[ip];
      return copy;
    });
  }, []);

  const handleRecordScanHistory = useCallback((item: ScanHistoryItem) => {
    setScanHistory((prev) => [item, ...prev].slice(0, 12));
  }, []);

  const handleClearHistory = useCallback(() => {
    setScanHistory([]);
  }, []);

  const handleInspectTools = useCallback((ip: string) => {
    setInspectTargetIp(ip);
    setActiveTab('tools');
  }, []);

  const navItems: {
    id: ActiveTab;
    label: string;
    icon: React.FC<{className?: string}>;
  }[] = [
    {id: 'scanner', label: 'Quét IP', icon: Radar},
    {id: 'tools', label: 'Cổng & Ping', icon: Activity},
    {id: 'saved', label: 'Đã lưu', icon: Bookmark},
    {id: 'settings', label: 'Cài đặt', icon: Settings},
  ];

  return (
    <div className="min-h-screen bg-[#f4f6f8] dark:bg-[#0b0f14] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Bar Contract: Single-row 3-zone on Desktop, compact 48px bar on Mobile */}
      <header className="sticky top-0 z-30 h-12 lg:h-16 bg-[#f4f6f8]/90 dark:bg-[#0b0f14]/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 pt-safe">
        <div className="mx-auto max-w-6xl h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Title */}
          <button
            type="button"
            onClick={() => setActiveTab('scanner')}
            className="text-base lg:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0"
          >
            Scaner IP
          </button>

          {/* Zone 2: Desktop Single-Line Nav Links */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden lg:flex items-center gap-6 text-sm font-medium"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic(10, settings.vibrationEnabled);
                    setActiveTab(item.id);
                  }}
                  className={`min-h-[44px] px-2 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? `${palette.accentText} border-current font-semibold`
                      : 'text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Contextual Action */}
          <div className="flex items-center shrink-0">
            {isInstallable || isInIframe ? (
              <PWAInstallButton palette={palette} variant="header" />
            ) : (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(10, settings.vibrationEnabled);
                  handleUpdateSettings({darkMode: !settings.darkMode});
                }}
                aria-label={
                  settings.darkMode
                    ? 'Chuyển sang giao diện sáng'
                    : 'Chuyển sang giao diện tối'
                }
                className="min-h-[44px] min-w-[44px] px-3 rounded-xl flex items-center justify-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                {settings.darkMode ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
                <span className="hidden sm:inline">
                  {settings.darkMode ? 'Giao diện sáng' : 'Giao diện tối'}
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-4 sm:pt-6 pb-24 lg:pb-12">
        <OfflineBanner />

        {activeTab === 'scanner' && (
          <ScannerView
            settings={settings}
            palette={palette}
            wifiInfo={wifiInfo}
            refreshingWifi={refreshingWifi}
            savedDevices={savedDevices}
            scanHistory={scanHistory}
            onRefreshWifi={refreshWifiInfo}
            onSaveDevice={handleSaveDevice}
            onRemoveSavedDevice={handleRemoveSavedDevice}
            onRecordScanHistory={handleRecordScanHistory}
            onScanningChange={setIsScanning}
            onUpdateSettings={handleUpdateSettings}
            onInspectTools={handleInspectTools}
          />
        )}

        {activeTab === 'tools' && (
          <PortPingView
            initialIp={inspectTargetIp}
            suggestedSubnet={wifiInfo.suggestedSubnet}
            settings={settings}
            palette={palette}
            savedDevices={savedDevices}
          />
        )}

        {activeTab === 'saved' && (
          <SavedDevicesView
            savedDevices={savedDevices}
            palette={palette}
            onSaveDevice={handleSaveDevice}
            onRemoveSavedDevice={handleRemoveSavedDevice}
            onInspectTools={handleInspectTools}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            palette={palette}
            wakeLockSupported={wakeLockSupported}
            isWakeLocked={isWakeLocked}
            onUpdateSettings={handleUpdateSettings}
            onClearHistory={handleClearHistory}
          />
        )}

        <footer className="mt-8 pt-5 border-t border-slate-200/80 dark:border-slate-800/80 text-center text-xs text-slate-500 dark:text-slate-400">
          Thiết kế bởi Trung Hiếu{' '}
          <span aria-hidden="true">·</span>{' '}
          <a
            href="tel:0984921090"
            className="font-mono tabular-nums hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
          >
            0984921090
          </a>{' '}
          <span aria-hidden="true">·</span>{' '}
          <span>Phiên bản V1.0</span>
        </footer>
      </main>

      {/* Mobile Bottom Navigation Bar (Android 16 thumb-zone anchor) */}
      <nav
        aria-label="Thanh điều hướng di động"
        className="fixed bottom-0 left-0 right-0 z-40 lg:hidden bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-4 h-14 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  triggerHaptic(10, settings.vibrationEnabled);
                  setActiveTab(item.id);
                }}
                className={`min-h-[44px] h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? palette.accentText
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[11px] font-medium leading-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
