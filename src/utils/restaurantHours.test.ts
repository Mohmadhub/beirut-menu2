import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateRestaurantStatus,
  formatArabicTime,
  formatEnglishTime,
  formatScheduleHoursAr,
  formatScheduleHoursEn,
  getZonedHoursMinutes,
  isWithinScheduleMinutes,
} from './restaurantHours';
import type { RestaurantScheduleConfig } from '../config/restaurantSchedule';

const DEFAULT_CFG: RestaurantScheduleConfig = {
  openHour: 10,
  openMinute: 0,
  closeHour: 1,
  closeMinute: 0,
  timezone: 'Asia/Baghdad',
  manualOverride: null,
};

test('isWithinScheduleMinutes handles overnight shifts crossing midnight (10:00 -> 01:00)', () => {
  const open = 10 * 60; // 600
  const close = 1 * 60; // 60

  assert.equal(isWithinScheduleMinutes(9 * 60 + 59, open, close), false); // 09:59 AM
  assert.equal(isWithinScheduleMinutes(10 * 60, open, close), true); // 10:00 AM
  assert.equal(isWithinScheduleMinutes(18 * 60 + 30, open, close), true); // 06:30 PM
  assert.equal(isWithinScheduleMinutes(23 * 60 + 59, open, close), true); // 11:59 PM
  assert.equal(isWithinScheduleMinutes(0, open, close), true); // 12:00 AM midnight
  assert.equal(isWithinScheduleMinutes(59, open, close), true); // 12:59 AM
  assert.equal(isWithinScheduleMinutes(60, open, close), false); // 01:00 AM closing cutoff
  assert.equal(isWithinScheduleMinutes(4 * 60 + 15, open, close), false); // 04:15 AM
});

test('isWithinScheduleMinutes handles same-day shifts cleanly (09:00 -> 22:00)', () => {
  const open = 9 * 60; // 540
  const close = 22 * 60; // 1320

  assert.equal(isWithinScheduleMinutes(8 * 60 + 59, open, close), false);
  assert.equal(isWithinScheduleMinutes(9 * 60, open, close), true);
  assert.equal(isWithinScheduleMinutes(15 * 60, open, close), true);
  assert.equal(isWithinScheduleMinutes(21 * 60 + 59, open, close), true);
  assert.equal(isWithinScheduleMinutes(22 * 60, open, close), false);
});

test('evaluateRestaurantStatus converts UTC Date to Asia/Baghdad (UTC+3) regardless of host TZ', () => {
  // 06:59 UTC = 09:59 Baghdad -> CLOSED
  const beforeOpen = evaluateRestaurantStatus({
    now: new Date('2026-12-10T06:59:00Z'),
    config: DEFAULT_CFG,
  });
  assert.equal(beforeOpen.baghdadHours, 9);
  assert.equal(beforeOpen.baghdadMinutes, 59);
  assert.equal(beforeOpen.isOpen, false);
  assert.equal(beforeOpen.statusLabelAr, 'مغلق الآن');
  assert.equal(beforeOpen.closedHintAr, 'يفتح الساعة 10:00 ص');

  // 07:00 UTC = 10:00 Baghdad -> OPEN
  const atOpen = evaluateRestaurantStatus({
    now: new Date('2026-12-10T07:00:00Z'),
    config: DEFAULT_CFG,
  });
  assert.equal(atOpen.baghdadHours, 10);
  assert.equal(atOpen.baghdadMinutes, 0);
  assert.equal(atOpen.isOpen, true);
  assert.equal(atOpen.statusLabelAr, 'مفتوح الآن');

  // 21:59 UTC = 00:59 Baghdad (next day) -> OPEN
  const pastMidnight = evaluateRestaurantStatus({
    now: new Date('2026-12-10T21:59:00Z'),
    config: DEFAULT_CFG,
  });
  assert.equal(pastMidnight.baghdadHours, 0);
  assert.equal(pastMidnight.baghdadMinutes, 59);
  assert.equal(pastMidnight.isOpen, true);

  // 22:00 UTC = 01:00 Baghdad -> CLOSED
  const atClose = evaluateRestaurantStatus({
    now: new Date('2026-12-10T22:00:00Z'),
    config: DEFAULT_CFG,
  });
  assert.equal(atClose.baghdadHours, 1);
  assert.equal(atClose.baghdadMinutes, 0);
  assert.equal(atClose.isOpen, false);
});

test('evaluateRestaurantStatus respects manualOverride and adminIsOpen emergency close', () => {
  // Normally closed at 04:00 Baghdad (01:00 UTC), forced OPEN
  const forcedOpen = evaluateRestaurantStatus({
    now: new Date('2026-12-10T01:00:00Z'),
    config: { ...DEFAULT_CFG, manualOverride: 'OPEN' },
  });
  assert.equal(forcedOpen.isOpen, true);
  assert.equal(forcedOpen.source, 'manual_override');

  // Normally open at 15:00 Baghdad (12:00 UTC), forced CLOSED
  const forcedClosed = evaluateRestaurantStatus({
    now: new Date('2026-12-10T12:00:00Z'),
    config: { ...DEFAULT_CFG, manualOverride: 'CLOSED' },
  });
  assert.equal(forcedClosed.isOpen, false);
  assert.equal(forcedClosed.source, 'manual_override');

  // Normally open at 15:00 Baghdad, closed via admin toggle
  const adminClosed = evaluateRestaurantStatus({
    now: new Date('2026-12-10T12:00:00Z'),
    config: DEFAULT_CFG,
    adminIsOpen: false,
  });
  assert.equal(adminClosed.isOpen, false);
  assert.equal(adminClosed.source, 'admin_closed');
});

test('Arabic & English schedule formatting helpers produce expected labels', () => {
  assert.equal(formatArabicTime(10, 0), '10:00 ص');
  assert.equal(formatArabicTime(1, 0), '1:00 ص');
  assert.equal(formatArabicTime(0, 30), '12:30 ص');
  assert.equal(formatArabicTime(12, 0), '12:00 م');
  assert.equal(formatArabicTime(15, 45), '3:45 م');

  assert.equal(formatEnglishTime(10, 0), '10:00 AM');
  assert.equal(formatEnglishTime(1, 0), '1:00 AM');

  assert.equal(formatScheduleHoursAr(DEFAULT_CFG), '10:00 ص – 1:00 ص');
  assert.equal(formatScheduleHoursEn(DEFAULT_CFG), '10:00 AM – 1:00 AM');

  const zoned = getZonedHoursMinutes(new Date('2026-12-10T21:00:00Z'), 'Asia/Baghdad');
  assert.deepEqual(zoned, { hours: 0, minutes: 0 });
});
