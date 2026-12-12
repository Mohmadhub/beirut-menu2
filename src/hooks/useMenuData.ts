import { useCallback, useEffect, useState } from 'react';
import { apiFetch, safeReadJson } from '../lib/apiClient';
import {
  getFallbackMenuData,
  OFFICIAL_BASRA_BRANCHES,
  OFFICIAL_BASRA_DELIVERY_ZONES,
} from '../data/fallbackMenu';
import type { MenuResponseDTO } from '../types/menu';

interface UseMenuResult {
  data: MenuResponseDTO | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}

let initialMenuPromise: Promise<MenuResponseDTO> | null = null;

async function fetchMenuPayload(): Promise<MenuResponseDTO> {
  const res = await apiFetch('/api/menu');
  const json = await safeReadJson<MenuResponseDTO & { error?: string }>(res);
  if (!res.ok) {
    throw new Error(json?.error || 'تعذر تحميل المنيو');
  }
  const branches =
    Array.isArray(json.branches) && json.branches.length > 0
      ? json.branches
      : OFFICIAL_BASRA_BRANCHES;
  const deliveryZones =
    Array.isArray(json.deliveryZones) && json.deliveryZones.length > 0
      ? json.deliveryZones
      : OFFICIAL_BASRA_DELIVERY_ZONES;
  return {
    ...(json as MenuResponseDTO),
    branches,
    deliveryZones,
  };
}

if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/admin')) {
  initialMenuPromise = fetchMenuPayload();
}

export function useMenuData(): UseMenuResult {
  const [data, setData] = useState<MenuResponseDTO | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (usePrefetch = false) => {
    try {
      setError(null);
      const payload =
        usePrefetch && initialMenuPromise
          ? await initialMenuPromise
          : await fetchMenuPayload();
      initialMenuPromise = null;
      setData(payload);
    } catch {
      initialMenuPromise = null;
      // Graceful fallback ensures Vercel/offline users never see a JSON.parse error or blank screen
      setData((prev) => prev ?? getFallbackMenuData());
      setError(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(true);
  }, [load]);

  const reload = useCallback(() => load(false), [load]);

  return { data, loading, error, reload };
}
