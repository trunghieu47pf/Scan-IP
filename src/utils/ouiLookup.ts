const OUI_PREFIX_MAP: Record<string, string> = {
  '00:1A:2B': 'Ayecom Technology',
  '00:50:56': 'VMware',
  '00:0C:29': 'VMware',
  '08:00:27': 'Oracle VirtualBox',
  'DC:A6:32': 'Raspberry Pi Trading',
  'E4:5F:01': 'Raspberry Pi Trading',
  'B8:27:EB': 'Raspberry Pi Foundation',
  'D8:3A:DD': 'Raspberry Pi Ltd',
  '2C:CF:67': 'Raspberry Pi Ltd',
  '00:11:32': 'Synology Inc.',
  '90:09:D0': 'Synology Inc.',
  '24:5E:BE': 'QNAP Systems',
  '00:08:9B': 'ICP Electronics / QNAP',
  'F4:F5:D8': 'Google Inc.',
  '54:60:09': 'Google Inc.',
  '3C:5A:B4': 'Google Inc.',
  'A4:77:33': 'Google Inc.',
  '18:B4:30': 'Nest Labs (Google)',
  'D4:F5:47': 'Google Nest',
  '28:6C:07': 'Xiaomi Communications',
  '64:09:80': 'Xiaomi Communications',
  '78:11:DC': 'Xiaomi Communications',
  '34:CE:00': 'Xiaomi Communications',
  '50:EC:50': 'Xiaomi Communications',
  'F0:B4:29': 'Xiaomi Communications',
  '58:44:98': 'Xiaomi Communications',
  '04:CF:8C': 'Xiaomi Communications',
  'C4:0B:CB': 'Xiaomi Communications',
  '50:C7:BF': 'TP-Link Technologies',
  'AC:84:C6': 'TP-Link Technologies',
  'EC:08:6B': 'TP-Link Technologies',
  'D8:07:B6': 'TP-Link Technologies',
  'B0:95:75': 'TP-Link Technologies',
  '14:EB:B6': 'TP-Link Systems',
  '98:DA:C4': 'TP-Link Systems',
  'C0:06:C3': 'TP-Link Systems',
  '04:92:26': 'ASUSTek Computer',
  '1C:87:2C': 'ASUSTek Computer',
  '2C:56:DC': 'ASUSTek Computer',
  'F8:32:E4': 'ASUSTek Computer',
  '50:46:5D': 'ASUSTek Computer',
  '30:85:A9': 'ASUSTek Computer',
  '74:DA:88': 'Edimax / Asus',
  'F0:9F:C2': 'Ubiquiti Networks',
  '24:A4:3C': 'Ubiquiti Networks',
  '78:8A:20': 'Ubiquiti Networks',
  'FC:EC:DA': 'Ubiquiti Inc.',
  '74:83:C2': 'Ubiquiti Inc.',
  'D4:CA:6D': 'MikroTik (Routerboard)',
  '4C:5E:0C': 'MikroTik (Routerboard)',
  '6C:3B:6B': 'MikroTik (Routerboard)',
  'B8:69:F4': 'MikroTik (Routerboard)',
  'DC:2C:6E': 'MikroTik (Routerboard)',
  '24:0A:C4': 'Espressif (ESP32/ESP8266)',
  '30:AE:A4': 'Espressif (ESP32/ESP8266)',
  'A4:CF:12': 'Espressif (ESP32/ESP8266)',
  'CC:50:E3': 'Espressif (ESP32/ESP8266)',
  'EC:FA:BC': 'Espressif (ESP32/ESP8266)',
  '84:CC:A8': 'Espressif (ESP32/ESP8266)',
  'C0:25:E9': 'TP-Link / Tenda',
  'C8:3A:35': 'Tenda Technology',
  '50:2B:73': 'Tenda Technology',
  'D8:32:14': 'Tenda Technology',
  '28:2C:B2': 'TP-Link / Viettel ONT',
  '48:8F:5A': 'MikroTik',
  '00:E0:4C': 'Realtek Semiconductor',
  '52:54:00': 'QEMU / KVM Virtual NIC',
  '00:1B:21': 'Intel Corporate',
  '3C:97:0E': 'Intel / Lenovo',
  'A4:4C:C8': 'Dell Inc.',
  'F8:B1:56': 'Dell Inc.',
  '3C:D9:2B': 'Hewlett Packard',
  '10:60:4B': 'Hewlett Packard',
  '28:C6:8E': 'NETGEAR',
  'A0:40:A0': 'NETGEAR',
  'C0:56:27': 'Belkin / Linksys',
  '00:18:F8': 'Cisco-Linksys',
  'C0:74:AD': 'Grandstream Networks',
  'B4:A3:82': 'Hikvision Digital',
  'C0:56:E3': 'Hikvision Digital',
  '44:19:B6': 'Hikvision Digital',
  'BC:AD:28': 'Hikvision Digital',
  '90:02:A9': 'Zhejiang Dahua',
  '3C:EF:8C': 'Zhejiang Dahua',
  'A0:BD:1D': 'Zhejiang Dahua',
  '00:16:3E': 'Xen Virtual NIC',
  'AC:BC:32': 'Apple, Inc.',
  'F0:18:98': 'Apple, Inc.',
  '3C:06:30': 'Apple, Inc.',
  'A8:60:B6': 'Apple, Inc.',
  'DC:A9:04': 'Apple, Inc.',
  '28:CF:E9': 'Apple, Inc.',
  '00:1C:B3': 'Apple, Inc.',
  '8C:85:90': 'Apple, Inc.',
  '34:23:BA': 'Samsung Electronics',
  '8C:77:12': 'Samsung Electronics',
  'BC:14:85': 'Samsung Electronics',
  '00:16:32': 'Samsung Electronics',
  'AC:5F:3E': 'Samsung Electronics',
  'D0:22:BE': 'Samsung Electronics',
  '00:24:54': 'Samsung Electronics',
  '48:5A:3F': 'Huawei Technologies',
  '88:CE:FA': 'Huawei Technologies',
  'E0:24:7F': 'Huawei Technologies',
  '70:72:3C': 'Huawei Technologies',
  '20:A6:80': 'Huawei Technologies',
  'A4:50:46': 'OPPO / Realme',
  '1C:77:F6': 'OPPO Mobile',
  '94:D9:B3': 'OPPO Mobile',
  'C4:E1:A1': 'Vivo Mobile',
  '00:09:B0': 'Onkyo / Sony',
  'AC:9B:0A': 'Sony Corporation',
  'B4:E6:2A': 'LG Electronics',
  '78:5D:C8': 'LG Electronics',
  '00:0E:58': 'Sonos, Inc.',
  '48:A6:B8': 'Sonos, Inc.',
  'F0:F0:A4': 'Amazon Technologies',
  '68:54:FD': 'Amazon Technologies',
  '10:CE:A9': 'Texas Instruments',
  'D8:F1:5B': 'Tuya Smart IoT',
};

export function normalizeMac(input: string): string | null {
  const cleaned = input.replace(/[^a-fA-F0-9]/g, '').toUpperCase();
  if (cleaned.length < 6) return null;
  const pairs: string[] = [];
  for (let i = 0; i < Math.min(cleaned.length, 12); i += 2) {
    if (i + 1 < cleaned.length) {
      pairs.push(cleaned.slice(i, i + 2));
    }
  }
  return pairs.join(':');
}

export function isRandomizedMac(mac: string): boolean {
  const cleaned = mac.replace(/[^a-fA-F0-9]/g, '');
  if (cleaned.length < 2) return false;
  const firstOctet = parseInt(cleaned.slice(0, 2), 16);
  // Locally administered bit (bit 1 of first octet) indicates randomized Wi-Fi MAC on Android 10+ / Android 16
  return (firstOctet & 0x02) === 0x02;
}

export function lookupOuiVendor(mac: string): {
  vendor: string | null;
  normalized: string | null;
  randomized: boolean;
} {
  const normalized = normalizeMac(mac);
  if (!normalized) {
    return {vendor: null, normalized: null, randomized: false};
  }
  const prefix = normalized.slice(0, 8);
  const randomized = isRandomizedMac(normalized);
  const vendor = OUI_PREFIX_MAP[prefix] ?? null;
  return {vendor, normalized, randomized};
}

export function getSampleOuiEntries(): {prefix: string; vendor: string}[] {
  return Object.entries(OUI_PREFIX_MAP)
    .slice(0, 24)
    .map(([prefix, vendor]) => ({prefix, vendor}));
}
