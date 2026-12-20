'use client';

import { useCallback, useEffect, useRef } from 'react';

interface WakeLockSentinelLike {
  released?: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: string, listener: () => void) => void;
}

/**
 * Keeps the mobile/desktop screen awake while an audio recording is active.
 * Automatically re-acquires the wake lock when the tab returns to foreground
 * (browsers release screen wake locks on visibility hidden) and releases cleanly
 * when recording stops or the component unmounts.
 */
export function useScreenWakeLock(isActive: boolean) {
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);
  const isActiveRef = useRef<boolean>(isActive);
  isActiveRef.current = isActive;

  const acquireWakeLock = useCallback(async () => {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
      return false;
    }
    try {
      if (sentinelRef.current && !sentinelRef.current.released) {
        return true;
      }
      const wakeLockApi = (navigator as Navigator & {
        wakeLock?: { request?: (type: 'screen') => Promise<WakeLockSentinelLike> };
      }).wakeLock;
      if (!wakeLockApi?.request) return false;

      const sentinel = await wakeLockApi.request('screen');
      // If recording already stopped while awaiting permission/wakeLock, release immediately
      if (!isActiveRef.current) {
        await sentinel.release().catch(() => {});
        return false;
      }
      sentinelRef.current = sentinel;
      sentinel.addEventListener?.('release', () => {
        if (sentinelRef.current === sentinel) {
          sentinelRef.current = null;
        }
      });
      return true;
    } catch {
      // Fail gracefully (e.g. battery saver mode, older WebView, or background tab)
      return false;
    }
  }, []);

  const releaseWakeLock = useCallback(async () => {
    const current = sentinelRef.current;
    sentinelRef.current = null;
    if (!current) return;
    try {
      if (!current.released) {
        await current.release();
      }
    } catch {
      // Ignore errors if browser already released the sentinel
    }
  }, []);

  useEffect(() => {
    if (!isActive) {
      void releaseWakeLock();
      return;
    }

    void acquireWakeLock();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && isActiveRef.current) {
        void acquireWakeLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isActive, acquireWakeLock, releaseWakeLock]);

  useEffect(() => {
    return () => {
      isActiveRef.current = false;
      void releaseWakeLock();
    };
  }, [releaseWakeLock]);

  return { acquireWakeLock, releaseWakeLock };
}
