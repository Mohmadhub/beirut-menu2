import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveQuickAddSelection, resolveTopBestSellers } from './bestSellers';
import type { ProductDTO } from '../types/menu';

function makeProduct(overrides: Partial<ProductDTO> = {}): ProductDTO {
  return {
    id: 'p-1',
    categoryId: 'cat-1',
    name: 'دجاجة كاملة مشوية عالفحم',
    slug: 'whole-chicken',
    description: '',
    ingredients: '',
    price: 19000,
    imageUrl: '/images/charcoal.jpg',
    visualKey: 'charcoal_chicken',
    isAvailable: true,
    isVisible: true,
    isFeatured: false,
    requiresCustomization: false,
    sortOrder: 1,
    variants: [],
    addons: [],
    ...overrides,
  };
}

test('resolveTopBestSellers returns top 3 available featured items with Arabic rank labels', () => {
  const products: ProductDTO[] = [
    makeProduct({ id: 'p1', name: 'غير متوفر', isFeatured: true, isAvailable: false, sortOrder: 1 }),
    makeProduct({ id: 'p2', name: 'عادي 1', isFeatured: false, sortOrder: 1 }),
    makeProduct({ id: 'p3', name: 'ثاني', isFeatured: true, sortOrder: 3 }),
    makeProduct({ id: 'p4', name: 'أول', isFeatured: true, sortOrder: 2 }),
    makeProduct({ id: 'p5', name: 'ثالث', isFeatured: true, sortOrder: 4 }),
    makeProduct({ id: 'p6', name: 'رابع', isFeatured: true, sortOrder: 5 }),
  ];

  const top = resolveTopBestSellers(products, 3);
  assert.equal(top.length, 3);
  assert.deepEqual(
    top.map((t) => [t.product.id, t.rank, t.rankLabel]),
    [
      ['p4', 1, '#الأفضل 1'],
      ['p3', 2, '#الأفضل 2'],
      ['p5', 3, '#الأفضل 3'],
    ]
  );
});

test('resolveQuickAddSelection picks default variant price cleanly', () => {
  const product = makeProduct({
    price: 19000,
    variants: [
      {
        id: 'v-rice',
        productId: 'p-1',
        groupName: 'التقديم',
        name: 'مع الرز المبهر',
        priceDelta: 2000,
        priceOverride: null,
        isDefault: false,
        isRequired: true,
        sortOrder: 2,
      },
      {
        id: 'v-plain',
        productId: 'p-1',
        groupName: 'التقديم',
        name: 'بدون رز',
        priceDelta: 0,
        priceOverride: null,
        isDefault: true,
        isRequired: true,
        sortOrder: 1,
      },
    ],
  });

  const selection = resolveQuickAddSelection(product);
  assert.equal(selection.variantId, 'v-plain');
  assert.equal(selection.variantName, 'بدون رز');
  assert.equal(selection.unitPrice, 19000);
});
