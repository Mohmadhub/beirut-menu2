import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Check, Minus, Pencil, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { selectCartSubtotal, useCartStore } from '../../stores/cartStore';
import { calculateLineTotal, calculateOrderTotals, formatIQD } from '../../utils/pricing';
import { getUpsellCartQuantity, resolveCarouselUpsellProducts } from '../../utils/upsell';
import { DishMedia } from '../../components/customer/DishMedia';
import type { BranchDTO, CartItem, CategoryDTO, OfferDTO, ProductDTO } from '../../types/menu';

interface CartPageProps {
  products: ProductDTO[];
  categories?: CategoryDTO[];
  offers: OfferDTO[];
  branches?: BranchDTO[];
  onBackToMenu: () => void;
  onProceedCheckout: () => void;
  onEditCartItem: (product: ProductDTO, cartItem: CartItem) => void;
}

export function CartPage({
  products,
  categories = [],
  offers,
  onBackToMenu,
  onProceedCheckout,
  onEditCartItem,
}: CartPageProps) {
  const items = useCartStore((s) => s.items);
  const orderNote = useCartStore((s) => s.orderNote);
  const promoCode = useCartStore((s) => s.promoCode);
  const addItem = useCartStore((s) => s.addItem);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const clearCart = useCartStore((s) => s.clearCart);
  const setOrderNote = useCartStore((s) => s.setOrderNote);

  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  const subtotal = selectCartSubtotal(items);
  const totalsPreview = calculateOrderTotals({
    items: items.map((i) => ({
      productId: i.productId,
      lineTotal: calculateLineTotal(
        i.unitPrice,
        i.addons.map((a) => a.price),
        i.quantity
      ),
    })),
    fulfillmentType: 'pickup',
    deliveryFee: 0,
    offers,
    promoCode,
  });

  const productMap = new Map(products.map((p) => [p.id, p]));
  const upsellProducts = resolveCarouselUpsellProducts(products, categories);

  const handleQuickAddUpsell = (product: ProductDTO) => {
    addItem(
      {
        productId: product.id,
        name: product.name,
        imageUrl: product.imageUrl,
        visualKey: product.visualKey,
        basePrice: product.price,
        unitPrice: product.price,
        addons: [],
        notes: '',
      },
      1
    );
    setJustAddedId(product.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 650);
  };

  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-2xl flex-col bg-white md:border-x md:border-[#F1F1F1]">
      {/* Top Header Bar (RTL) */}
      <header className="flex shrink-0 items-center justify-between border-b border-[#F1F1F1] bg-white px-4 py-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToMenu}
            aria-label="العودة للمنيو"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#111827] hover:bg-[#F9FAFB] transition-colors"
          >
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>
          <h1 className="text-lg font-extrabold text-[#111827]">سلة التسوق</h1>
        </div>

        <button
          type="button"
          onClick={clearCart}
          disabled={items.length === 0}
          aria-label="إفراغ السلة"
          data-testid="clear-cart-button"
          className="flex h-10 w-10 items-center justify-center rounded-full text-[#6B7280] hover:bg-red-50 hover:text-[#C9182B] disabled:opacity-35 disabled:pointer-events-none transition-colors"
        >
          <Trash2 className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      {items.length === 0 ? (
        <main className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#F1F1F1] bg-[#F9FAFB] text-[#C91827]">
            <ShoppingBag className="h-8 w-8" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-lg font-extrabold text-[#111827]">سلة التسوق فارغة</h2>
          <p className="mt-1 text-xs text-[#6B7280]">
            أضف أطباقك المفضلة من منيو مطعم بيروت لإتمام الطلب.
          </p>
          <button
            type="button"
            onClick={onBackToMenu}
            className="mt-6 rounded-[14px] bg-[#C9182B] px-6 py-3 text-sm font-bold text-white shadow-[0_6px_18px_rgba(201,24,43,0.25)] hover:bg-[#A91020] transition-colors"
          >
            تصفح المنيو
          </button>
        </main>
      ) : (
        <>
          {/* Scrollable Cart Content */}
          <main className="flex-1 overflow-y-auto overscroll-contain touch-pan-y no-scrollbar">
            {/* Cart Items List */}
            <div className="divide-y divide-[#F1F1F1] px-4">
              {items.map((item) => {
                const lineTotal = calculateLineTotal(
                  item.unitPrice,
                  item.addons.map((a) => a.price),
                  item.quantity
                );
                const productObj = productMap.get(item.productId);

                return (
                  <div
                    key={item.signature}
                    className="flex items-start justify-between gap-3.5 py-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-[15px] font-bold text-[#111827] leading-snug">
                          {item.name}
                        </h2>
                      </div>

                      {(item.variantName || item.addons.length > 0 || item.notes) && (
                        <p className="mt-1 text-xs text-[#6B7280] leading-relaxed">
                          {[
                            item.variantName,
                            item.addons.length > 0
                              ? item.addons.map((a) => a.name).join('، ')
                              : null,
                            item.notes ? `ملاحظة: ${item.notes}` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}

                      <p className="mt-1.5 text-sm font-extrabold text-[#111827] tabular-nums">
                        {formatIQD(lineTotal)}
                      </p>

                      <div className="mt-2.5 flex items-center gap-3">
                        <div
                          dir="ltr"
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#F1F1F1] bg-[#F9FAFB] px-1.5 py-1"
                        >
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.signature, item.quantity - 1)}
                            aria-label={`إنقاص كمية ${item.name}`}
                            className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#111827] shadow-2xs hover:text-[#C9182B] transition-colors"
                          >
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <span className="min-w-[1.5rem] text-center text-xs font-extrabold text-[#111827] tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.signature, item.quantity + 1)}
                            aria-label={`زيادة كمية ${item.name}`}
                            className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#111827] shadow-2xs hover:text-[#C9182B] transition-colors"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        {productObj &&
                          (productObj.variants.length > 0 ||
                            productObj.addons.length > 0 ||
                            item.notes) && (
                            <button
                              type="button"
                              onClick={() => onEditCartItem(productObj, item)}
                              className="inline-flex items-center gap-1 text-xs font-bold text-[#6B7280] hover:text-[#C9182B] transition-colors"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                              <span>تعديل</span>
                            </button>
                          )}
                      </div>
                    </div>

                    <div className="w-20 shrink-0">
                      <DishMedia
                        imageUrl={item.imageUrl}
                        visualKey={item.visualKey}
                        name={item.name}
                        aspectClassName="aspect-[3/4]"
                        sizes="80px"
                        width={160}
                        height={213}
                        enableHoverZoom={false}
                        className="rounded-[12px]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Subtle Add More Items Link */}
            <div className="border-t border-[#F1F1F1] px-4 py-3">
              <button
                type="button"
                onClick={onBackToMenu}
                className="inline-flex items-center gap-1 text-sm font-extrabold text-[#C9182B] hover:text-[#A91020] transition-colors"
              >
                <span>إضافة عناصر</span>
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Horizontal Upsell Carousel */}
            {upsellProducts.length > 0 && (
              <section
                aria-label="أضف إلى طلبك"
                data-testid="cart-upsell-carousel"
                className="border-t-[6px] border-[#F9FAFB] pt-4 pb-5"
              >
                <h2 className="px-4 mb-3 text-base font-extrabold text-[#111827]">
                  أضف إلى طلبك
                </h2>
                <div className="flex gap-3 overflow-x-auto overscroll-x-contain no-scrollbar px-4 pb-1 snap-x snap-mandatory touch-pan-x">
                  {upsellProducts.map((upsell) => {
                    const qtyInCart = getUpsellCartQuantity(items, upsell.id);
                    const isJustAdded = justAddedId === upsell.id;

                    return (
                      <div
                        key={upsell.id}
                        className="flex w-[124px] sm:w-[132px] shrink-0 snap-start flex-col"
                      >
                        <div className="relative aspect-[4/5] w-full">
                          <DishMedia
                            imageUrl={upsell.imageUrl}
                            visualKey={upsell.visualKey}
                            name={upsell.name}
                            aspectClassName="aspect-[4/5]"
                            sizes="132px"
                            width={240}
                            height={300}
                            enableHoverZoom={false}
                            showFallbackLabel={false}
                            className="rounded-[14px]"
                          />
                          {qtyInCart > 0 && (
                            <span className="absolute top-1.5 right-1.5 z-10 rounded-full bg-[#111827]/85 px-1.5 py-0.5 text-[10px] font-extrabold text-white tabular-nums">
                              ×{qtyInCart}
                            </span>
                          )}
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.88 }}
                            onClick={() => handleQuickAddUpsell(upsell)}
                            aria-label={`إضافة ${upsell.name}`}
                            className="absolute bottom-2 left-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-[#C9182B] text-white shadow-[0_4px_12px_rgba(201,24,43,0.34)] ring-2 ring-white hover:bg-[#A91020] transition-colors"
                          >
                            {isJustAdded ? (
                              <Check className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Plus className="h-4 w-4" aria-hidden="true" />
                            )}
                          </motion.button>
                        </div>

                        <p className="mt-2 line-clamp-2 text-xs font-bold text-[#111827] leading-snug">
                          {upsell.name}
                        </p>
                        <p className="mt-0.5 text-xs font-extrabold text-[#C9182B] tabular-nums">
                          {formatIQD(upsell.price)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </main>

          {/* Fixed Bottom Section (Notes + Primary CTA) */}
          <footer className="shrink-0 border-t border-[#F1F1F1] bg-white px-4 pt-3 pb-safe shadow-[0_-4px_20px_rgba(0,0,0,0.04)] space-y-2.5">
            {totalsPreview.discountAmount > 0 && (
              <div className="flex items-center justify-between text-xs font-bold text-[#15803D]">
                <span>
                  {totalsPreview.appliedPromoCode
                    ? totalsPreview.appliedOfferTitle
                    : `خصم العرض (${totalsPreview.appliedOfferTitle})`}
                </span>
                <span className="tabular-nums">
                  -{formatIQD(totalsPreview.discountAmount)} (بدلاً من {formatIQD(subtotal)})
                </span>
              </div>
            )}

            <input
              type="text"
              value={orderNote}
              onChange={(e) => setOrderNote(e.target.value)}
              placeholder="إضافة ملاحظات"
              aria-label="إضافة ملاحظات"
              className="h-11 w-full rounded-[12px] border border-[#F1F1F1] bg-[#F9FAFB] px-3.5 text-xs sm:text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#C9182B] focus:bg-white focus:outline-none"
            />

            <button
              type="button"
              onClick={onProceedCheckout}
              data-testid="proceed-checkout-button"
              className="flex h-12 w-full items-center justify-between rounded-[14px] bg-[#C9182B] px-5 text-sm sm:text-base font-extrabold text-white shadow-[0_6px_18px_rgba(201,24,43,0.28)] hover:bg-[#A91020] active:scale-[0.99] transition-all"
            >
              <span>متابعة الطلب</span>
              <span className="tabular-nums">{formatIQD(totalsPreview.totalAmount)}</span>
            </button>
          </footer>
        </>
      )}
    </div>
  );
}
