import test from 'node:test';
import assert from 'node:assert/strict';
import type { CartItem, CategoryDTO, ProductDTO } from '../types/menu';
import {
  getUpsellCartQuantity,
  resolveCarouselUpsellProducts,
} from './upsell';

const CATEGORIES: CategoryDTO[] = [
  { id: 'c1', slug: 'charcoal-chicken', name: 'المشاوي عالفحم', sortOrder: 1, isActive: true },
  { id: 'c2', slug: 'sides-sauces', name: 'الإضافات والصوصات', sortOrder: 7, isActive: true },
  { id: 'c3', slug: 'drinks', name: 'المشروبات', sortOrder: 8, isActive: true },
];

const PRODUCTS: ProductDTO[] = [
  {
    id: 'p-chicken',
    categoryId: 'c1',
    slug: 'whole-charcoal-chicken',
    name: 'دجاجة كاملة مشوية عالفحم',
    description: '',
    ingredients: '',
    price: 19000,
    imageUrl: '',
    visualKey: 'charcoal_chicken',
    isAvailable: true,
    isVisible: true,
    isFeatured: true,
    requiresCustomization: true,
    sortOrder: 1,
    variants: [
      {
        id: 'v1',
        productId: 'p-chicken',
        groupName: 'التقديم',
        name: 'بدون رز',
        priceDelta: 0,
        priceOverride: 19000,
        isDefault: true,
        isRequired: true,
        sortOrder: 1,
      },
    ],
    addons: [],
  },
  {
    id: 'p-toum',
    categoryId: 'c2',
    slug: 'garlic-toum-sauce',
    name: 'صوص ثومية',
    description: '',
    ingredients: '',
    price: 500,
    imageUrl: '',
    visualKey: 'sauce_toum',
    isAvailable: true,
    isVisible: true,
    isFeatured: false,
    requiresCustomization: false,
    sortOrder: 26,
    variants: [],
    addons: [],
  },
  {
    id: 'p-fries',
    categoryId: 'c2',
    slug: 'french-fries',
    name: 'فنگر',
    description: '',
    ingredients: '',
    price: 2000,
    imageUrl: '',
    visualKey: 'fries',
    isAvailable: true,
    isVisible: true,
    isFeatured: false,
    requiresCustomization: false,
    sortOrder: 24,
    variants: [],
    addons: [],
  },
  {
    id: 'p-pepsi',
    categoryId: 'c3',
    slug: 'soft-drink-cold',
    name: 'مشروب غازي',
    description: '',
    ingredients: '',
    price: 500,
    imageUrl: '',
    visualKey: 'soft_drink',
    isAvailable: true,
    isVisible: true,
    isFeatured: false,
    requiresCustomization: false,
    sortOrder: 29,
    variants: [],
    addons: [],
  },
];

function makeCartItem(overrides: Partial<CartItem>): CartItem {
  return {
    signature: 'sig',
    productId: 'p-chicken',
    name: 'دجاجة كاملة مشوية عالفحم',
    imageUrl: '',
    visualKey: 'charcoal_chicken',
    basePrice: 19000,
    unitPrice: 19000,
    addons: [],
    notes: '',
    quantity: 1,
    ...overrides,
  };
}

test('resolveCarouselUpsellProducts returns prioritized sides, drinks, and sauces excluding main dishes', () => {
  const upsells = resolveCarouselUpsellProducts(PRODUCTS, CATEGORIES);
  assert.deepEqual(
    upsells.map((p) => p.id),
    ['p-fries', 'p-pepsi', 'p-toum']
  );
});

test('getUpsellCartQuantity sums quantities for a specific upsell product ID', () => {
  const items = [
    makeCartItem({ productId: 'p-pepsi', quantity: 2, signature: 'a' }),
    makeCartItem({ productId: 'p-pepsi', quantity: 1, signature: 'b' }),
    makeCartItem({ productId: 'p-chicken', quantity: 1, signature: 'c' }),
  ];
  assert.equal(getUpsellCartQuantity(items, 'p-pepsi'), 3);
  assert.equal(getUpsellCartQuantity(items, 'p-fries'), 0);
});
