import type { ProductDTO } from '../types/menu';

export const BEST_SELLER_RANK_LABELS = ['#الأفضل 1', '#الأفضل 2', '#الأفضل 3'] as const;

export interface RankedBestSeller {
  product: ProductDTO;
  rank: 1 | 2 | 3;
  rankLabel: string;
}

/**
 * Resolves the top best-selling available dishes from the active menu
 * and attaches Arabic rank labels ("#الأفضل 1", "#الأفضل 2", "#الأفضل 3").
 */
export function resolveTopBestSellers(
  products: ProductDTO[],
  limit = 3
): RankedBestSeller[] {
  const safeLimit = Math.max(0, Math.min(3, limit));
  if (safeLimit === 0) return [];

  const eligible = products
    .filter((p) => p.isVisible && p.isAvailable)
    .slice()
    .sort((a, b) => {
      if (a.isFeatured !== b.isFeatured) {
        return a.isFeatured ? -1 : 1;
      }
      return a.sortOrder - b.sortOrder;
    })
    .slice(0, safeLimit);

  return eligible.map((product, index) => ({
    product,
    rank: (index + 1) as 1 | 2 | 3,
    rankLabel: BEST_SELLER_RANK_LABELS[index] ?? `#الأفضل ${index + 1}`,
  }));
}

/**
 * Resolves the default variant & initial unit price for one-tap quick-add.
 */
export function resolveQuickAddSelection(product: ProductDTO): {
  variantId?: string;
  variantName?: string;
  unitPrice: number;
} {
  if (product.variants.length === 0) {
    return { unitPrice: product.price };
  }

  const sorted = product.variants.slice().sort((a, b) => a.sortOrder - b.sortOrder);
  const chosen = sorted.find((v) => v.isDefault) ?? sorted[0];

  const unitPrice =
    typeof chosen.priceOverride === 'number' && chosen.priceOverride >= 0
      ? chosen.priceOverride
      : Math.max(0, product.price + chosen.priceDelta);

  return {
    variantId: chosen.id,
    variantName: chosen.name,
    unitPrice,
  };
}
