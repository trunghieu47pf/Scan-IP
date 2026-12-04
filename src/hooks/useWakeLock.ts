import {useEffect, useRef, useState} from 'react';

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener: (type: string, listener: () => void) => void;
}

export function useWakeLock(active: boolean) {
  const [isWakeLocked, setIsWakeLocked] = useState(false);
  const [supported] = useState(
    () => typeof navigator !== 'undefined' && 'wakeLock' in navigator,
  );
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function acquire() {
      if (!active || !supported) {
        if (sentinelRef.current && !sentinelRef.current.released) {
          await sentinelRef.current.release().catch(() => {});
        }
        sentinelRef.current = null;
        if (!cancelled) setIsWakeLocked(false);
        return;
      }

      try {
        const nav = navigator as unknown as {
          wakeLock: {request: (type: 'screen') => Promise<WakeLockSentinelLike>};
        };
        const sentinel = await nav.wakeLock.request('screen');
        if (cancelled) {
          await sentinel.release().catch(() => {});
          return;
        }
        sentinelRef.current = sentinel;
        setIsWakeLocked(true);
        sentinel.addEventListener('release', () => {
          if (!cancelled) setIsWakeLocked(false);
        });
      } catch {
        if (!cancelled) setIsWakeLocked(false);
      }
    }

    acquire();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && active) {
        acquire();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      if (sentinelRef.current && !sentinelRef.current.released) {
        sentinelRef.current.release().catch(() => {});
        sentinelRef.current = null;
      }
    };
  }, [active, supported]);

  return {isWakeLocked, supported};
}
