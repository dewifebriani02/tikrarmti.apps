'use client';

import { useState, useEffect, useCallback } from 'react';

export interface AlumniAccessState {
  window: {
    enabled: boolean;
    batch_id: string | null;
    batch_name?: string | null;
    opened_at: string | null;
    expires_at: string | null;
    duration_hours: number;
    opened_by: string | null;
    opened_by_name?: string | null;
  } | null;
  isWindowActive: boolean;
  remainingSeconds: number;
  expiresAtWib: string | null;
  isAlumni: boolean;
  isAllowedByAlumniWindow: boolean;
}

export function useAlumniRegistrationAccess(batchId?: string | null) {
  const [data, setData] = useState<AlumniAccessState | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const qs = batchId ? `?batchId=${encodeURIComponent(batchId)}` : '';
      const res = await fetch(`/api/pendaftaran/alumni-access${qs}`, { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        if (json?.success && json?.data) {
          setData(json.data as AlumniAccessState);
        }
      }
    } catch (err) {
      console.error('Failed loading alumni registration access:', err);
    } finally {
      setIsLoading(false);
    }
  }, [batchId]);

  useEffect(() => {
    setIsLoading(true);
    refresh();
  }, [refresh]);

  return {
    alumniAccess: data,
    isLoading,
    refresh,
  };
}
