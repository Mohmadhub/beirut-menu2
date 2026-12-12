import test from 'node:test';
import assert from 'node:assert/strict';
import { createOrderSchema } from './order';

const VALID_PRODUCT_UUID = '11111111-1111-4111-8111-111111111111';

test('createOrderSchema accepts valid delivery order', () => {
  const result = createOrderSchema.safeParse({
    customerName: 'مصطفى كريم',
    customerPhone: '07701234567',
    fulfillmentType: 'delivery',
    paymentMethod: 'cash_on_delivery',
    deliveryAddress: 'المنصور شارع 14 رمضان',
    items: [{ productId: VALID_PRODUCT_UUID, quantity: 2, addonIds: [] }],
  });
  assert.equal(result.success, true);
});

test('createOrderSchema rejects delivery order missing address', () => {
  const result = createOrderSchema.safeParse({
    customerName: 'مصطفى كريم',
    customerPhone: '07701234567',
    fulfillmentType: 'delivery',
    paymentMethod: 'cash_on_delivery',
    deliveryAddress: '',
    items: [{ productId: VALID_PRODUCT_UUID, quantity: 1, addonIds: [] }],
  });
  assert.equal(result.success, false);
});

test('createOrderSchema rejects dine_in without table number', () => {
  const result = createOrderSchema.safeParse({
    customerName: 'سارة علي',
    customerPhone: '07801234567',
    fulfillmentType: 'dine_in',
    paymentMethod: 'cash_on_pickup',
    tableNumber: '',
    items: [{ productId: VALID_PRODUCT_UUID, quantity: 1, addonIds: [] }],
  });
  assert.equal(result.success, false);
});
