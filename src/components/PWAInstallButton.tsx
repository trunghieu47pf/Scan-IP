import React, {useState} from 'react';
import {Download, ExternalLink, Share, Smartphone, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {ThemePalette} from '../utils/themes';

interface PWAInstallButtonProps {
  palette: ThemePalette;
  variant?: 'header' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  palette,
  variant = 'header',
}) => {
  const {isInstallable, isInstalled, isIOS, isInIframe, install} =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-4 py-3.5 text-sm text-slate-700 dark:text-slate-200">
          <Smartphone className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>Ứng dụng Scaner IP đã được cài đặt trên thiết bị của bạn.</span>
        </div>
      );
    }
    return null;
  }

  // If viewed inside AI Studio iframe (studio.google.com), open Scaner IP's own URL in a top-level tab first
  if (isInIframe) {
    const appUrl = typeof window !== 'undefined' ? window.location.href : '/';
    if (variant === 'header') {
      return (
        <a
          href={appUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-transform active:scale-[0.98] ${palette.accentSoftBg} ${palette.accentSoftText} border ${palette.accentBorder}`}
        >
          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
          <span>Mở tab riêng để cài</span>
        </a>
      );
    }

    return (
      <div className="space-y-3">
        <p className="text-xs text-amber-700 dark:text-amber-300 leading-relaxed">
          Bạn đang xem Scaner IP bên trong trang <strong>studio.google.com</strong>. Nếu bấm cài đặt ngay tại đây, Chrome sẽ cài nhầm trang Google AI Studio. Hãy bấm nút bên dưới để mở riêng <strong>Scaner IP</strong> sang tab mới rồi bấm cài đặt.
        </p>
        <a
          href={appUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex w-full min-h-[46px] items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-transform active:scale-[0.98] ${palette.accentBg} ${palette.accentBgHover} ${palette.accentOnBg}`}
        >
          <ExternalLink className="h-4 w-4 shrink-0" />
          <span>Mở riêng Scaner IP để cài đặt</span>
        </a>
      </div>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0 transition-transform active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 ${palette.accentBg} ${palette.accentBgHover} ${palette.accentOnBg} ${palette.focusRing}`}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>Cài đặt Scaner IP</span>
      </button>
    );
  }

  if (isIOS || variant === 'card') {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 ${palette.focusRing}`}
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>{isIOS ? 'Cài lên iPhone' : 'Hướng dẫn cài Android'}</span>
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-guide-title"
          >
            <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
              <div className="flex items-start justify-between gap-4">
                <h3
                  id="pwa-guide-title"
                  className="text-lg font-semibold text-slate-900 dark:text-slate-50"
                >
                  {isIOS
                    ? 'Thêm Scaner IP vào Màn hình chính'
                    : 'Cài đặt Scaner IP lên Android 16'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                  aria-label="Đóng"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {isIOS ? (
                <ol className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
                  <li className="flex items-center gap-2">
                    <span>1. Nhấn nút</span>
                    <Share className="h-4 w-4 inline shrink-0" />
                    <strong>Chia sẻ</strong>
                    <span>trên thanh Safari.</span>
                  </li>
                  <li>
                    2. Cuộn xuống và chọn <strong>Thêm vào MH chính</strong>.
                  </li>
                </ol>
              ) : (
                <ol className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  <li>
                    1. Đảm bảo thanh địa chỉ Chrome đang hiển thị link của{' '}
                    <strong>Scaner IP</strong> (không phải studio.google.com).
                  </li>
                  <li>
                    2. Nhấn biểu tượng menu <strong>⋮</strong> ở góc trên bên
                    phải và chọn <strong>Thêm vào màn hình chính</strong> →{' '}
                    <strong>Cài đặt</strong>.
                  </li>
                  <li>
                    3. Biểu tượng <strong>Scaner IP</strong> sẽ xuất hiện trên
                    màn hình chính Android 16.
                  </li>
                </ol>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className={`mt-6 w-full min-h-[44px] rounded-2xl py-2.5 text-sm font-semibold transition-colors ${palette.accentBg} ${palette.accentOnBg}`}
              >
                Đã hiểu
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
