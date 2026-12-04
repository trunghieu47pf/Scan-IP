import React, {useMemo, useState} from 'react';
import {
  Activity,
  Bookmark,
  Cpu,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {DeviceCategory, SavedDevice} from '../types/network';
import {DEVICE_CATEGORIES, getCategoryMeta} from '../utils/deviceMeta';
import {isValidIpv4} from '../utils/networkScanner';
import {lookupOuiVendor} from '../utils/ouiLookup';
import {ThemePalette} from '../utils/themes';

interface SavedDevicesViewProps {
  savedDevices: Record<string, SavedDevice>;
  palette: ThemePalette;
  onSaveDevice: (device: SavedDevice) => void;
  onRemoveSavedDevice: (ip: string) => void;
  onInspectTools: (ip: string) => void;
}

export const SavedDevicesView: React.FC<SavedDevicesViewProps> = ({
  savedDevices,
  palette,
  onSaveDevice,
  onRemoveSavedDevice,
  onInspectTools,
}) => {
  const [macInput, setMacInput] = useState('');
  const [search, setSearch] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  // Manual add form
  const [newIp, setNewIp] = useState('192.168.1.');
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState<DeviceCategory>('router');
  const [newMac, setNewMac] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const ouiResult = useMemo(() => {
    if (!macInput.trim()) return null;
    return lookupOuiVendor(macInput);
  }, [macInput]);

  const deviceList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return Object.values(savedDevices)
      .filter((d) => {
        if (!q) return true;
        return (
          d.ip.toLowerCase().includes(q) ||
          d.customName.toLowerCase().includes(q) ||
          (d.vendor || '').toLowerCase().includes(q) ||
          (d.mac || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.ip.localeCompare(b.ip, undefined, {numeric: true}));
  }, [savedDevices, search]);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanIp = newIp.trim();
    if (!isValidIpv4(cleanIp)) {
      setFormError('Địa chỉ IPv4 không hợp lệ.');
      return;
    }
    const cleanName = newName.trim() || `Thiết bị ${cleanIp}`;
    const macInfo = newMac.trim() ? lookupOuiVendor(newMac) : null;

    onSaveDevice({
      ip: cleanIp,
      customName: cleanName,
      category: newCat,
      mac: macInfo?.normalized || (newMac.trim() || undefined),
      vendor: macInfo?.vendor || undefined,
      lastSeenAt: Date.now(),
    });

    setNewIp('192.168.1.');
    setNewName('');
    setNewMac('');
    setFormError(null);
    setShowAddForm(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Offline OUI MAC Vendor Lookup */}
      <section className="lg:col-span-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div
            className={`h-10 w-10 rounded-2xl flex items-center justify-center shrink-0 ${palette.accentSoftBg} ${palette.accentText}`}
          >
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900 dark:text-slate-50">
              Tra cứu hãng qua MAC (OUI)
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Hoạt động ngoại tuyến, nhận diện MAC ngẫu nhiên Android 16.
            </p>
          </div>
        </div>

        <div>
          <label
            htmlFor="mac-lookup-input"
            className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5"
          >
            Nhập địa chỉ MAC hoặc 6 ký tự đầu
          </label>
          <input
            id="mac-lookup-input"
            type="text"
            value={macInput}
            onChange={(e) => setMacInput(e.target.value)}
            placeholder="Ví dụ: DC:A6:32:10:20:30 hoặc 50:C7:BF"
            className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            {mac: '50:C7:BF:11:22:33', label: 'TP-Link'},
            {mac: 'DC:A6:32:AA:BB:CC', label: 'Raspberry Pi'},
            {mac: '28:6C:07:12:34:56', label: 'Xiaomi'},
            {mac: 'B4:A3:82:01:02:03', label: 'Hikvision'},
          ].map((ex) => (
            <button
              key={ex.mac}
              type="button"
              onClick={() => setMacInput(ex.mac)}
              className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {ex.label}
            </button>
          ))}
        </div>

        {ouiResult && (
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">
                Chuẩn hóa MAC
              </span>
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                {ouiResult.normalized || 'Chưa đủ 6 ký tự hex'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">
                Nhà sản xuất
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 text-right">
                {ouiResult.vendor || 'Chưa có trong từ điển cục bộ'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">
                Loại địa chỉ MAC
              </span>
              <span className="font-medium text-slate-700 dark:text-slate-300 text-right">
                {ouiResult.randomized
                  ? 'MAC ngẫu nhiên (Private Wi-Fi Address)'
                  : 'MAC phần cứng gốc (OUI toàn cầu)'}
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Right: Saved Devices Bookmarks */}
      <section className="lg:col-span-7 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
              Thiết bị đã lưu ({deviceList.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Gắn tên gợi nhớ cho Router, NAS, Camera để nhận diện nhanh lần quét sau.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className={`min-h-[42px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${palette.accentBg} ${palette.accentOnBg}`}
          >
            <Plus className="h-4 w-4" />
            <span>Thêm thiết bị</span>
          </button>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleAddSubmit}
            className="rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  Địa chỉ IP
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={newIp}
                  onChange={(e) => setNewIp(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  Tên thiết bị
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ví dụ: Modem Viettel"
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  Loại thiết bị
                </label>
                <select
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value as DeviceCategory)}
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
                >
                  {DEVICE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  Địa chỉ MAC (tùy chọn)
                </label>
                <input
                  type="text"
                  value={newMac}
                  onChange={(e) => setNewMac(e.target.value)}
                  placeholder="AA:BB:CC:DD:EE:FF"
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            {formError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {formError}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="min-h-[40px] px-4 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800"
              >
                Hủy
              </button>
              <button
                type="submit"
                className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold ${palette.accentBg} ${palette.accentOnBg}`}
              >
                Lưu lại
              </button>
            </div>
          </form>
        )}

        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Lọc thiết bị đã lưu..."
            className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
        </div>

        {deviceList.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <Bookmark className="h-7 w-7 mx-auto text-slate-400" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Chưa có thiết bị nào được lưu
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Chạm vào bất kỳ IP nào sau khi quét hoặc nhấn "Thêm thiết bị" ở trên.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {deviceList.map((d) => {
              const cat = getCategoryMeta(d.category);
              const Icon = cat.icon;
              return (
                <div
                  key={d.ip}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 ${palette.accentSoftBg} ${palette.accentText}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
                        {d.customName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        <span className="font-mono tabular-nums">{d.ip}</span>
                        <span> · {cat.label}</span>
                        {d.vendor && <span> · {d.vendor}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onInspectTools(d.ip)}
                      aria-label={`Kiểm tra cổng và ping ${d.ip}`}
                      className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Activity className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveSavedDevice(d.ip)}
                      aria-label={`Xóa ${d.customName}`}
                      className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-rose-500 hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
