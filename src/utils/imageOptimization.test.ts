import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveImageLoadingProps,
  resolveOptimizedImage,
  shouldUsePriorityImage,
} from './imageOptimization';

test('resolveOptimizedImage maps local dish PNGs to responsive 280w/480w WebP with original fallback', () => {
  const result = resolveOptimizedImage('/assets/aistudio/image_2cc6e85f.png', 'dish');
  assert.equal(result.src, '/assets/optimized/image_2cc6e85f-480w.webp');
  assert.equal(
    result.srcSet,
    '/assets/optimized/image_2cc6e85f-280w.webp 280w, /assets/optimized/image_2cc6e85f-480w.webp 480w'
  );
  assert.equal(result.sizes, '(max-width: 640px) 150px, 200px');
  assert.equal(result.fallbackSrc, '/assets/aistudio/image_2cc6e85f.png');
});

test('resolveOptimizedImage maps legacy src/assets/images JPGs to WebP', () => {
  const result = resolveOptimizedImage(
    '/src/assets/images/beirut_charcoal_chicken_1796754612022.jpg',
    'dish'
  );
  assert.equal(
    result.src,
    '/assets/optimized/beirut_charcoal_chicken_1796754612022-480w.webp'
  );
  assert.equal(
    result.fallbackSrc,
    '/src/assets/images/beirut_charcoal_chicken_1796754612022.jpg'
  );
});

test('resolveOptimizedImage maps logo to 96w/192w WebP', () => {
  const result = resolveOptimizedImage('/assets/aistudio/image_96bd9560.png', 'logo');
  assert.equal(result.src, '/assets/optimized/image_96bd9560-96w.webp');
  assert.equal(
    result.srcSet,
    '/assets/optimized/image_96bd9560-96w.webp 96w, /assets/optimized/image_96bd9560-192w.webp 192w'
  );
  assert.equal(result.sizes, '40px');
  assert.equal(result.fallbackSrc, '/assets/aistudio/image_96bd9560.png');
});

test('resolveOptimizedImage preserves external and uploaded URLs untouched', () => {
  const uploaded = resolveOptimizedImage('/uploads/custom-dish.png', 'dish');
  assert.equal(uploaded.src, '/uploads/custom-dish.png');
  assert.equal(uploaded.srcSet, undefined);
  assert.equal(uploaded.fallbackSrc, '/uploads/custom-dish.png');
});

test('resolveImageLoadingProps separates above-the-fold priority from below-the-fold lazy loading', () => {
  assert.deepEqual(resolveImageLoadingProps(true), {
    loading: 'eager',
    decoding: 'async',
    fetchPriority: 'high',
  });
  assert.deepEqual(resolveImageLoadingProps(false), {
    loading: 'lazy',
    decoding: 'async',
    fetchPriority: 'low',
  });
});

test('shouldUsePriorityImage limits eager loading strictly to above-the-fold cards', () => {
  assert.equal(shouldUsePriorityImage({ isBestSeller: true, index: 0 }), true);
  assert.equal(shouldUsePriorityImage({ isBestSeller: true, index: 2 }), true);
  assert.equal(shouldUsePriorityImage({ isBestSeller: true, index: 3 }), false);

  assert.equal(
    shouldUsePriorityImage({ sectionIndex: 0, index: 0, hasBestSellersSection: true }),
    true
  );
  assert.equal(
    shouldUsePriorityImage({ sectionIndex: 0, index: 1, hasBestSellersSection: true }),
    false
  );
  assert.equal(
    shouldUsePriorityImage({ sectionIndex: 0, index: 2, hasBestSellersSection: false }),
    true
  );
  assert.equal(
    shouldUsePriorityImage({ sectionIndex: 1, index: 0, hasBestSellersSection: false }),
    false
  );
});
