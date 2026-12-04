import React from 'react';
import {WifiOff} from 'lucide-react';
import {useOnlineStatus} from '../hooks/useOnlineStatus';

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="mx-auto mb-3 max-w-6xl rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs font-medium text-amber-800 dark:text-amber-200 flex items-center gap-2"
    >
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>
        Không có kết nối Internet — Quét IP nội bộ & dữ liệu đã lưu vẫn hoạt động ngoại tuyến.
      </span>
    </div>
  );
};
