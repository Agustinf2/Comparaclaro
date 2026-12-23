import { useCallback, useEffect, useState } from 'react';
import type { MarketSnapshot } from '../shared/types.ts';

const STORAGE_KEY = 'comparaclaro_last_snapshot_v1';

export interface WorkerStats {
  refreshCount: number;
  sourceStatus: 'live' | 'partial' | 'fallback';
  updatedAt: string;
  nextRefreshAt: string;
  refreshIntervalMinutes: number;
}

export function useMarketData() {
  const [snapshot, setSnapshot] = useState<MarketSnapshot | null>(() => {
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      return cached ? (JSON.parse(cached) as MarketSnapshot) : null;
    } catch {
      return null;
    }
  });
  const [workerStats, setWorkerStats] = useState<WorkerStats | null>(null);
  const [loading, setLoading] = useState<boolean>(!snapshot);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [refreshMessage, setRefreshMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const fetchSnapshot = useCallback(async () => {
    try {
      setError(null);
      const res = await fetch('/api/snapshot');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { snapshot: MarketSnapshot; worker: WorkerStats };
      setSnapshot(data.snapshot);
      setWorkerStats(data.worker);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data.snapshot));
      } catch {
        // Ignore storage quota errors
      }
    } catch {
      setError('No se pudo actualizar el snapshot desde el servidor. Mostrando último caché disponible.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSnapshot();
    const poll = setInterval(() => {
      void fetchSnapshot();
    }, 5 * 60 * 1000);
    return () => clearInterval(poll);
  }, [fetchSnapshot]);

  const triggerManualRefresh = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    setRefreshMessage(null);
    try {
      const res = await fetch('/api/worker/refresh', { method: 'POST' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as {
        refreshed: boolean;
        cooldownRemainingSec: number;
        snapshot: MarketSnapshot;
        worker: WorkerStats;
      };
      setSnapshot(data.snapshot);
      setWorkerStats(data.worker);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data.snapshot));
      } catch {
        // Ignore
      }
      if (data.refreshed) {
        setRefreshMessage('Cotizaciones actualizadas desde el worker.');
      } else if (data.cooldownRemainingSec > 0) {
        setRefreshMessage(`Caché reciente. Próxima actualización manual en ${data.cooldownRemainingSec}s.`);
      }
    } catch {
      setRefreshMessage('Sin conexión para refrescar; se mantienen las últimas tasas.');
    } finally {
      setRefreshing(false);
      setTimeout(() => setRefreshMessage(null), 4000);
    }
  }, [refreshing]);

  return {
    snapshot,
    workerStats,
    loading,
    refreshing,
    refreshMessage,
    error,
    isOnline,
    refetch: fetchSnapshot,
    triggerManualRefresh,
  };
}
