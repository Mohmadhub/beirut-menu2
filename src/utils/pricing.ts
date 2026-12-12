import type { FulfillmentType, OfferDTO, PaymentMethod } from '../types/menu';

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

export function formatIQD(amount: number): string {
  const safe = Math.round(Number.isFinite(amount) ? amount : 0);
  return `${safe.toLocaleString('en-US')} د.ع`;
}

export function formatIQDCode(amount: number): string {
  const safe = Math.round(Number.isFinite(amount) ? amount : 0);
  return `${safe.toLocaleString('en-US')} IQD`;
}

export function calculateItemUnitPrice(
  basePrice: number,
  variantDelta = 0,
  variantOverride?: number | null
): number {
  if (typeof variantOverride === 'number' && variantOverride >= 0) {
    return variantOverride;
  }
  return Math.max(0, basePrice + variantDelta);
}

export function calculateLineTotal(
  unitPrice: number,
  addonPrices: number[],
  quantity: number
): number {
  const addonsSum = addonPrices.reduce((sum, p) => sum + Math.max(0, p), 0);
  return Math.max(0, (unitPrice + addonsSum) * Math.max(1, quantity));
}

export interface PricedLineInput {
  productId: string;
  lineTotal: number;
}

export interface OrderTotalsResult {
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  appliedOfferTitle: string;
  appliedPromoCode: string;
  promoDiscountAmount: number;
  totalAmount: number;
}

export function calculateOrderTotals(params: {
  items: PricedLineInput[];
  fulfillmentType: FulfillmentType;
  deliveryFee: number;
  offers: OfferDTO[];
  promoCode?: string;
}): OrderTotalsResult {
  const subtotal = params.items.reduce((sum, item) => sum + Math.max(0, item.lineTotal), 0);
  const deliveryFee =
    params.fulfillmentType === 'delivery' ? Math.max(0, params.deliveryFee) : 0;

  let bestDiscount = 0;
  let appliedOfferTitle = '';
  let appliedPromoCode = '';

  for (const offer of params.offers) {
    if (!offer.isActive) continue;
    if (subtotal < offer.minOrderAmount) continue;

    const eligibleSubtotal =
      offer.applicableProductIds.length === 0
        ? subtotal
        : params.items
            .filter((i) => offer.applicableProductIds.includes(i.productId))
            .reduce((s, i) => s + i.lineTotal, 0);

    if (eligibleSubtotal <= 0) continue;

    let discount = 0;
    if (offer.discountType === 'percentage') {
      discount = Math.round((eligibleSubtotal * Math.min(100, offer.discountValue)) / 100);
    } else {
      discount = Math.min(eligibleSubtotal, offer.discountValue);
    }

    if (discount > bestDiscount) {
      bestDiscount = discount;
      appliedOfferTitle = offer.title;
    }
  }

  const promo = resolvePromoCode(params.promoCode);
  const promoDiscountAmount = calculatePromoDiscountAmount(promo, subtotal);
  if (promo && promoDiscountAmount > 0 && promoDiscountAmount >= bestDiscount) {
    bestDiscount = promoDiscountAmount;
    appliedOfferTitle = promo.title;
    appliedPromoCode = promo.code;
  }

  const totalAmount = Math.max(0, subtotal - bestDiscount + deliveryFee);

  return {
    subtotal,
    deliveryFee,
    discountAmount: bestDiscount,
    appliedOfferTitle,
    appliedPromoCode,
    promoDiscountAmount,
    totalAmount,
  };
}

export function normalizeWhatsAppPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('07') && digits.length === 11) {
    return `964${digits.slice(1)}`;
  }
  if (digits.startsWith('7') && digits.length === 10) {
    return `964${digits}`;
  }
  return digits;
}

export interface WhatsAppMessagePayload {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  fulfillmentType: FulfillmentType;
  paymentMethod: PaymentMethod;
  branchName?: string;
  deliveryZoneName?: string;
  deliveryAddress?: string;
  nearestLandmark?: string;
  deliveryNotes?: string;
  pickupTime?: string;
  tableNumber?: string;
  items: {
    productName: string;
    variantName?: string;
    quantity: number;
    lineTotal: number;
    addons: { addonName: string; addonPrice: number }[];
    notes?: string;
  }[];
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  appliedOfferTitle?: string;
  totalAmount: number;
}

const FULFILLMENT_LABELS: Record<FulfillmentType, string> = {
  delivery: 'توصيل للمنزل',
  pickup: 'استلام من الفرع',
  dine_in: 'الطلب على الطاولة',
};

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash_on_delivery: 'نقداً عند التوصيل',
  cash_on_pickup: 'نقداً عند الاستلام',
};

export function buildWhatsAppOrderMessage(order: WhatsAppMessagePayload): string {
  const lines: string[] = [
    `*طلب جديد — مطعم بيروت*`,
    `رقم الطلب: *${order.orderNumber}*`,
    `------------------------`,
    `الاسم: ${order.customerName}`,
    `الهاتف: ${order.customerPhone}`,
    `طريقة الاستلام: ${FULFILLMENT_LABELS[order.fulfillmentType]}`,
    `طريقة الدفع: ${PAYMENT_LABELS[order.paymentMethod]}`,
  ];

  if (order.branchName) {
    lines.push(`الفرع: ${order.branchName}`);
  }

  if (order.fulfillmentType === 'delivery') {
    if (order.deliveryZoneName) lines.push(`المنطقة: ${order.deliveryZoneName}`);
    if (order.deliveryAddress) lines.push(`العنوان: ${order.deliveryAddress}`);
    if (order.nearestLandmark) lines.push(`أقرب نقطة دالة: ${order.nearestLandmark}`);
    if (order.deliveryNotes) lines.push(`ملاحظات التوصيل: ${order.deliveryNotes}`);
  } else if (order.fulfillmentType === 'pickup') {
    if (order.pickupTime) lines.push(`وقت الاستلام: ${order.pickupTime}`);
  } else if (order.fulfillmentType === 'dine_in') {
    if (order.tableNumber) lines.push(`رقم الطاولة: ${order.tableNumber}`);
  }

  lines.push(`------------------------`);
  lines.push(`*تفاصيل الطلب:*`);

  for (const item of order.items) {
    const variantSuffix = item.variantName ? ` (${item.variantName})` : '';
    lines.push(`• ${item.quantity} × ${item.productName}${variantSuffix} — ${formatIQD(item.lineTotal)}`);
    if (item.addons.length > 0) {
      const addonNames = item.addons.map((a) => a.addonName).join('، ');
      lines.push(`  إضافات: ${addonNames}`);
    }
    if (item.notes?.trim()) {
      lines.push(`  ملاحظة: ${item.notes.trim()}`);
    }
  }

  lines.push(`------------------------`);
  lines.push(`المجموع الفرعي: ${formatIQD(order.subtotal)}`);
  if (order.discountAmount > 0) {
    const offerLabel = order.appliedOfferTitle ? ` (${order.appliedOfferTitle})` : '';
    lines.push(`الخصم${offerLabel}: -${formatIQD(order.discountAmount)}`);
  }
  if (order.fulfillmentType === 'delivery') {
    lines.push(`رسوم التوصيل: ${formatIQD(order.deliveryFee)}`);
  }
  lines.push(`*الإجمالي النهائي: ${formatIQD(order.totalAmount)}*`);
  lines.push(`------------------------`);
  lines.push(`يرجى مراجعة الطلب وتأكيده من قبل إدارة المطعم.`);

  return lines.join('\n');
}

export function resolveBranchWhatsAppNumber(
  branch?: {
    whatsappNumber?: string | null;
    phonePrimary?: string | null;
    phone?: string | null;
  } | null,
  fallbackPhone = '9647806559944'
): string {
  const candidate =
    branch?.whatsappNumber?.trim() ||
    branch?.phonePrimary?.trim() ||
    branch?.phone?.trim() ||
    fallbackPhone;
  return normalizeWhatsAppPhone(candidate) || normalizeWhatsAppPhone(fallbackPhone);
}

export function buildWhatsAppUrl(restaurantPhone: string, message: string): string {
  const normalized = normalizeWhatsAppPhone(restaurantPhone);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}
