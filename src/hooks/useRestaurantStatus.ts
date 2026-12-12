import { useEffect, useState } from 'react';
import {
  RESTAURANT_SCHEDULE_CONFIG,
  type RestaurantScheduleConfig,
} from '../config/restaurantSchedule';
import {
  evaluateRestaurantStatus,
  type RestaurantLiveStatus,
} from '../utils/restaurantHours';

export interface UseRestaurantStatusOptions {
  adminIsOpen?: boolean;
  config?: RestaurantScheduleConfig;
  refreshIntervalMs?: number;
}

export function useRestaurantStatus(
  options?: UseRestaurantStatusOptions
): RestaurantLiveStatus {
  const adminIsOpen = options?.adminIsOpen;
  const config = options?.config ?? RESTAURANT_SCHEDULE_CONFIG;
  const refreshIntervalMs = options?.refreshIntervalMs ?? 60_000;

  const [status, setStatus] = useState<RestaurantLiveStatus>(() =>
    evaluateRestaurantStatus({ adminIsOpen, config })
  );

  useEffect(() => {
    const update = () => {
      setStatus(evaluateRestaurantStatus({ adminIsOpen, config }));
    };

    update();

    const intervalId = window.setInterval(update, refreshIntervalMs);
    const onFocusOrVisibility = () => {
      if (document.visibilityState === 'visible') {
        update();
      }
    };

    window.addEventListener('focus', update);
    document.addEventListener('visibilitychange', onFocusOrVisibility);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', update);
      document.removeEventListener('visibilitychange', onFocusOrVisibility);
    };
  }, [adminIsOpen, config, refreshIntervalMs]);

  return status;
}
