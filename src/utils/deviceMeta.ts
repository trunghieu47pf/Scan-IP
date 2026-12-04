import React from 'react';
import {
  Camera,
  Cpu,
  HelpCircle,
  Laptop,
  Printer,
  Router,
  Server,
  Smartphone,
  Tv,
} from 'lucide-react';
import {DeviceCategory} from '../types/network';

export const DEVICE_CATEGORIES: {
  id: DeviceCategory;
  label: string;
  icon: React.FC<{className?: string}>;
}[] = [
  {id: 'router', label: 'Router / Modem', icon: Router},
  {id: 'phone', label: 'Điện thoại', icon: Smartphone},
  {id: 'laptop', label: 'Máy tính', icon: Laptop},
  {id: 'server', label: 'Máy chủ / NAS', icon: Server},
  {id: 'camera', label: 'Camera an ninh', icon: Camera},
  {id: 'tv', label: 'TV / Giải trí', icon: Tv},
  {id: 'printer', label: 'Máy in', icon: Printer},
  {id: 'iot', label: 'Thiết bị IoT', icon: Cpu},
  {id: 'unknown', label: 'Chưa phân loại', icon: HelpCircle},
];

export function getCategoryMeta(category: DeviceCategory) {
  return (
    DEVICE_CATEGORIES.find((c) => c.id === category) ||
    DEVICE_CATEGORIES[DEVICE_CATEGORIES.length - 1]
  );
}
