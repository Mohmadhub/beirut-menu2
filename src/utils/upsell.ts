import type { CartItem, CategoryDTO, ProductDTO } from '../types/menu';

const UPSELL_CATEGORY_SLUGS = new Set(['sides-sauces', 'drinks', 'mezze-salads']);

const UPSELL_VISUAL_PRIORITY: Record<string, number> = {
  fries: 1,
  soft_drink: 2,
  laban_drink: 3,
  sauce_cheese: 4,
  sauce_toum: 5,
  sauce_beirut: 6,
  rice: 7,
  mezze_platter: 8,
  hummus: 9,
  mutabbal: 10,
  jajik: 11,
};

export function resolveCarouselUpsellProducts(
  products: ProductDTO[],
  categories: CategoryDTO[] = []
): ProductDTO[] {
  const categoryById = new Map(categories.map((c) => [c.id, c]));

  const eligible = products.filter((p) => {
    if (!p.isAvailable || !p.isVisible) return false;
    if (p.requiresCustomization && p.variants.length > 0) return false;

    if (p.visualKey in UPSELL_VISUAL_PRIORITY) return true;
    const cat = categoryById.get(p.categoryId);
    if (cat && UPSELL_CATEGORY_SLUGS.has(cat.slug)) return true;

    return /فنگر|فنكر|بطاطا|مشروب|بيبسي|ببسي|كاكاكولا|لبن|صوص|ثومية|حمص|متبل|رز/i.test(p.name);
  });

  return eligible
    .slice()
    .sort((a, b) => {
      const pa = UPSELL_VISUAL_PRIORITY[a.visualKey] ?? 99;
      const pb = UPSELL_VISUAL_PRIORITY[b.visualKey] ?? 99;
      if (pa !== pb) return pa - pb;
      return a.sortOrder - b.sortOrder;
    })
    .slice(0, 8);
}

export function getUpsellCartQuantity(items: CartItem[], productId: string): number {
  return items.reduce(
    (sum, item) => (item.productId === productId ? sum + item.quantity : sum),
    0
  );
}
