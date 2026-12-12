import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePromoDiscountAmount,
  normalizePromoCode,
  resolvePromoCode,
} from './promo';
import { calculateOrderTotals } from './pricing';

test('normalizePromoCode trims whitespace and uppercases input', () => {
  assert.equal(normalizePromoCode('  beirut10 '), 'BEIRUT10');
  assert.equal(normalizePromoCode('beirut2000'), 'BEIRUT2000');
  assert.equal(normalizePromoCode(''), '');
});

test('resolvePromoCode validates BEIRUT10 and BEIRUT2000 and rejects unknown codes', () => {
  const ten = resolvePromoCode('beirut10');
  assert.ok(ten);
  assert.equal(ten.code, 'BEIRUT10');
  assert.equal(calculatePromoDiscountAmount(ten, 19000), 1900);

  const fixed = resolvePromoCode(' BEIRUT2000 ');
  assert.ok(fixed);
  assert.equal(fixed.code, 'BEIRUT2000');
  assert.equal(calculatePromoDiscountAmount(fixed, 19000), 2000);
  assert.equal(calculatePromoDiscountAmount(fixed, 1000), 1000);

  assert.equal(resolvePromoCode('INVALID'), null);
});

test('calculateOrderTotals applies promoCode discount accurately alongside delivery fee', () => {
  const withPercent = calculateOrderTotals({
    items: [{ productId: 'p1', lineTotal: 19000 }],
    fulfillmentType: 'pickup',
    deliveryFee: 3000,
    offers: [],
    promoCode: 'beirut10',
  });
  assert.equal(withPercent.discountAmount, 1900);
  assert.equal(withPercent.appliedPromoCode, 'BEIRUT10');
  assert.equal(withPercent.totalAmount, 17100);

  const withFixed = calculateOrderTotals({
    items: [{ productId: 'p1', lineTotal: 19000 }],
    fulfillmentType: 'delivery',
    deliveryFee: 3000,
    offers: [],
    promoCode: 'BEIRUT2000',
  });
  assert.equal(withFixed.discountAmount, 2000);
  assert.equal(withFixed.appliedPromoCode, 'BEIRUT2000');
  assert.equal(withFixed.totalAmount, 20000);
});
