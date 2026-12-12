import { useCallback, useEffect, useState } from 'react';
import { getFallbackMenuData } from '../data/fallbackMenu';
import type { MenuResponseDTO } from '../types/menu';

interface UseMenuResult {
  data: MenuResponseDTO | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}

export function useMenuData(): UseMenuResult {
  const [data, setData] = useState<MenuResponseDTO | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const payload = getFallbackMenuData();
      setData(payload);
    } catch (err: any) {
      setError(err?.message || 'تعذر تحميل المنيو');
      setData(getFallbackMenuData());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const reload = useCallback(() => load(), [load]);

  return { data, loading, error, reload };
}
