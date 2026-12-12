export interface PromoCodeDefinition {
  code: string;
  title: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  description: string;
}

export const PROMO_CODES: Record<string, PromoCodeDefinition> = {
  BEIRUT10: {
    code: 'BEIRUT10',
    title: 'كود خصم BEIRUT10',
    discountType: 'percentage',
    discountValue: 10,
    description: 'خصم 10% على إجمالي الطلب',
  },
  BEIRUT2000: {
    code: 'BEIRUT2000',
    title: 'كود خصم BEIRUT2000',
    discountType: 'fixed',
    discountValue: 2000,
    description: 'خصم فوري بقيمة 2,000 د.ع',
  },
};

export function normalizePromoCode(raw: string | null | undefined): string {
  return (raw ?? '').trim().toUpperCase();
}

export function resolvePromoCode(raw: string | null | undefined): PromoCodeDefinition | null {
  const normalized = normalizePromoCode(raw);
  if (!normalized) return null;
  return PROMO_CODES[normalized] ?? null;
}

export function calculatePromoDiscountAmount(
  promo: PromoCodeDefinition | null,
  subtotal: number
): number {
  if (!promo || subtotal <= 0) return 0;
  if (promo.discountType === 'percentage') {
    return Math.round((subtotal * Math.min(100, promo.discountValue)) / 100);
  }
  return Math.min(subtotal, Math.max(0, promo.discountValue));
}
