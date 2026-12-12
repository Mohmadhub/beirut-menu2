export type ManualScheduleOverride = 'OPEN' | 'CLOSED' | null;

export interface RestaurantScheduleConfig {
  openHour: number;
  openMinute: number;
  closeHour: number;
  closeMinute: number;
  timezone: string;
  manualOverride: ManualScheduleOverride;
}

export const RESTAURANT_SCHEDULE_CONFIG: RestaurantScheduleConfig = {
  openHour: 10, // 10:00 AM
  openMinute: 0,
  closeHour: 1, // 1:00 AM next day (overnight shift)
  closeMinute: 0,
  timezone: 'Asia/Baghdad',
  manualOverride: null,
};
