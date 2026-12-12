import {
  RESTAURANT_SCHEDULE_CONFIG,
  type RestaurantScheduleConfig,
} from '../config/restaurantSchedule';

export type RestaurantStatusSource = 'schedule' | 'manual_override' | 'admin_closed';

export interface RestaurantLiveStatus {
  isOpen: boolean;
  source: RestaurantStatusSource;
  nowMinutes: number;
  openMinutes: number;
  closeMinutes: number;
  baghdadHours: number;
  baghdadMinutes: number;
  openTimeAr: string;
  closeTimeAr: string;
  hoursLabelAr: string;
  hoursLabelEn: string;
  statusLabelAr: string;
  closedHintAr: string;
  checkoutNoticeAr: string;
}

export function getZonedHoursMinutes(
  date: Date,
  timezone: string
): { hours: number; minutes: number } {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: 'numeric',
      minute: 'numeric',
      hourCycle: 'h23',
    });
    const parts = formatter.formatToParts(date);
    const hourStr = parts.find((p) => p.type === 'hour')?.value ?? '0';
    const minuteStr = parts.find((p) => p.type === 'minute')?.value ?? '0';
    const hours = Number.parseInt(hourStr, 10) % 24;
    const minutes = Number.parseInt(minuteStr, 10) % 60;
    if (Number.isFinite(hours) && Number.isFinite(minutes)) {
      return { hours, minutes };
    }
  } catch {
    // Fallback below if timezone lookup fails
  }

  return {
    hours: date.getHours(),
    minutes: date.getMinutes(),
  };
}

export function formatArabicTime(hour24: number, minute: number): string {
  const normalizedHour = ((hour24 % 24) + 24) % 24;
  const normalizedMinute = Math.max(0, Math.min(59, Math.floor(minute)));
  const period = normalizedHour < 12 ? 'ص' : 'م';
  const hour12 = normalizedHour % 12 === 0 ? 12 : normalizedHour % 12;
  const paddedMinute = String(normalizedMinute).padStart(2, '0');
  return `${hour12}:${paddedMinute} ${period}`;
}

export function formatEnglishTime(hour24: number, minute: number): string {
  const normalizedHour = ((hour24 % 24) + 24) % 24;
  const normalizedMinute = Math.max(0, Math.min(59, Math.floor(minute)));
  const period = normalizedHour < 12 ? 'AM' : 'PM';
  const hour12 = normalizedHour % 12 === 0 ? 12 : normalizedHour % 12;
  const paddedMinute = String(normalizedMinute).padStart(2, '0');
  return `${hour12}:${paddedMinute} ${period}`;
}

export function formatScheduleHoursAr(
  config: RestaurantScheduleConfig = RESTAURANT_SCHEDULE_CONFIG
): string {
  return `${formatArabicTime(config.openHour, config.openMinute)} – ${formatArabicTime(
    config.closeHour,
    config.closeMinute
  )}`;
}

export function formatScheduleHoursEn(
  config: RestaurantScheduleConfig = RESTAURANT_SCHEDULE_CONFIG
): string {
  return `${formatEnglishTime(config.openHour, config.openMinute)} – ${formatEnglishTime(
    config.closeHour,
    config.closeMinute
  )}`;
}

export function isWithinScheduleMinutes(
  nowMinutes: number,
  openMinutes: number,
  closeMinutes: number
): boolean {
  if (closeMinutes <= openMinutes) {
    // Overnight shift crossing midnight (e.g. 10:00 AM -> 1:00 AM)
    return nowMinutes >= openMinutes || nowMinutes < closeMinutes;
  }
  // Standard same-day shift (e.g. 09:00 AM -> 11:00 PM)
  return nowMinutes >= openMinutes && nowMinutes < closeMinutes;
}

export function evaluateRestaurantStatus(options?: {
  now?: Date;
  config?: RestaurantScheduleConfig;
  adminIsOpen?: boolean;
}): RestaurantLiveStatus {
  const now = options?.now ?? new Date();
  const config = options?.config ?? RESTAURANT_SCHEDULE_CONFIG;
  const { hours: baghdadHours, minutes: baghdadMinutes } = getZonedHoursMinutes(
    now,
    config.timezone
  );

  const nowMinutes = baghdadHours * 60 + baghdadMinutes;
  const openMinutes = config.openHour * 60 + config.openMinute;
  const closeMinutes = config.closeHour * 60 + config.closeMinute;

  let isOpen: boolean;
  let source: RestaurantStatusSource;

  if (config.manualOverride === 'OPEN') {
    isOpen = true;
    source = 'manual_override';
  } else if (config.manualOverride === 'CLOSED') {
    isOpen = false;
    source = 'manual_override';
  } else if (options?.adminIsOpen === false) {
    isOpen = false;
    source = 'admin_closed';
  } else {
    isOpen = isWithinScheduleMinutes(nowMinutes, openMinutes, closeMinutes);
    source = 'schedule';
  }

  const openTimeAr = formatArabicTime(config.openHour, config.openMinute);
  const closeTimeAr = formatArabicTime(config.closeHour, config.closeMinute);
  const hoursLabelAr = `${openTimeAr} – ${closeTimeAr}`;
  const hoursLabelEn = formatScheduleHoursEn(config);
  const closedHintAr = `يفتح الساعة ${openTimeAr}`;

  return {
    isOpen,
    source,
    nowMinutes,
    openMinutes,
    closeMinutes,
    baghdadHours,
    baghdadMinutes,
    openTimeAr,
    closeTimeAr,
    hoursLabelAr,
    hoursLabelEn,
    statusLabelAr: isOpen ? 'مفتوح الآن' : 'مغلق الآن',
    closedHintAr,
    checkoutNoticeAr: `المطعم مغلق حالياً، ${closedHintAr} — يمكنك تجهيز طلبك أو إرسال رسالة عبر واتساب`,
  };
}
