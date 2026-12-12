import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatIQD,
  calculateItemUnitPrice,
  calculateLineTotal,
  calculateOrderTotals,
  normalizeWhatsAppPhone,
  resolveBranchWhatsAppNumber,
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
} from './pricing';
import type { OfferDTO } from '../types/menu';

test('formatIQD formats Iraqi dinar amounts consistently', () => {
  assert.equal(formatIQD(19000), '19,000 د.ع');
  assert.equal(formatIQD(500), '500 د.ع');
  assert.equal(formatIQD(0), '0 د.ع');
});

test('calculateItemUnitPrice handles variant overrides and deltas', () => {
  assert.equal(calculateItemUnitPrice(19000, 0, null), 19000);
  assert.equal(calculateItemUnitPrice(19000, 2000, null), 21000);
  assert.equal(calculateItemUnitPrice(4000, 0, 7000), 7000);
});

test('calculateLineTotal sums unit price and addons multiplied by quantity', () => {
  assert.equal(calculateLineTotal(7000, [500, 500], 2), 16000);
  assert.equal(calculateLineTotal(19000, [], 1), 19000);
});

test('calculateOrderTotals applies best eligible percentage or fixed offer and delivery fee', () => {
  const offers: OfferDTO[] = [
    {
      id: 'offer-1',
      title: 'خصم 10% فوق 25,000',
      description: '',
      discountType: 'percentage',
      discountValue: 10,
      minOrderAmount: 25000,
      applicableProductIds: [],
      isActive: true,
    },
  ];

  const underMin = calculateOrderTotals({
    items: [{ productId: 'p1', lineTotal: 19000 }],
    fulfillmentType: 'delivery',
    deliveryFee: 3000,
    offers,
  });
  assert.equal(underMin.subtotal, 19000);
  assert.equal(underMin.discountAmount, 0);
  assert.equal(underMin.deliveryFee, 3000);
  assert.equal(underMin.totalAmount, 22000);

  const overMin = calculateOrderTotals({
    items: [{ productId: 'p1', lineTotal: 30000 }],
    fulfillmentType: 'delivery',
    deliveryFee: 3000,
    offers,
  });
  assert.equal(overMin.discountAmount, 3000);
  assert.equal(overMin.totalAmount, 30000);

  const pickup = calculateOrderTotals({
    items: [{ productId: 'p1', lineTotal: 30000 }],
    fulfillmentType: 'pickup',
    deliveryFee: 3000,
    offers,
  });
  assert.equal(pickup.deliveryFee, 0);
  assert.equal(pickup.totalAmount, 27000);
});

test('normalizeWhatsAppPhone normalizes all 4 Basra branch numbers to Iraq 964 format', () => {
  assert.equal(normalizeWhatsAppPhone('07806559944'), '9647806559944');
  assert.equal(normalizeWhatsAppPhone('07716100088'), '9647716100088');
  assert.equal(normalizeWhatsAppPhone('07837777715'), '9647837777715');
  assert.equal(normalizeWhatsAppPhone('07741690690'), '9647741690690');
  assert.equal(normalizeWhatsAppPhone('+964 770 123 4567'), '9647701234567');
  assert.equal(normalizeWhatsAppPhone('7701234567'), '9647701234567');
});

test('resolveBranchWhatsAppNumber prefers branch whatsappNumber, then primary phone, then fallback', () => {
  assert.equal(
    resolveBranchWhatsAppNumber({ whatsappNumber: '9647837777715', phonePrimary: '07837777715' }),
    '9647837777715'
  );
  assert.equal(
    resolveBranchWhatsAppNumber({ whatsappNumber: '', phonePrimary: '07741690690' }),
    '9647741690690'
  );
  assert.equal(resolveBranchWhatsAppNumber(null, '07806559944'), '9647806559944');
});

test('buildWhatsAppOrderMessage includes branchName for delivery and routes WhatsApp URL to chosen branch', () => {
  const msg = buildWhatsAppOrderMessage({
    orderNumber: 'BRT-1042',
    customerName: 'علي حسين',
    customerPhone: '07701234567',
    fulfillmentType: 'delivery',
    paymentMethod: 'cash_on_delivery',
    branchName: 'فرع الزبير',
    deliveryZoneName: 'الزبير',
    deliveryAddress: 'سوق سوادي',
    nearestLandmark: 'قرب السوق المركزي',
    items: [
      {
        productName: 'دجاجة كاملة مشوية عالفحم',
        variantName: 'مع الرز',
        quantity: 1,
        lineTotal: 21500,
        addons: [{ addonName: 'ثومية إضافية', addonPrice: 500 }],
        notes: 'بدون بصل',
      },
    ],
    subtotal: 21500,
    deliveryFee: 3000,
    discountAmount: 0,
    totalAmount: 24500,
  });

  assert.match(msg, /BRT-1042/);
  assert.match(msg, /الفرع: فرع الزبير/);
  assert.match(msg, /علي حسين/);
  assert.match(msg, /دجاجة كاملة مشوية عالفحم \(مع الرز\)/);
  assert.match(msg, /ثومية إضافية/);
  assert.match(msg, /24,500 د\.ع/);

  const url = buildWhatsAppUrl('9647837777715', msg);
  assert.ok(url.startsWith('https://wa.me/9647837777715?text='));
});
