import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig, type PanInfo } from 'motion/react';
import { Check, Minus, Plus, X } from 'lucide-react';
import type { CartAddonSelection, CartItem, ProductDTO } from '../../types/menu';
import { SHEET_SPRING } from '../../animations/motionConfig';
import { DishMedia } from './DishMedia';
import { calculateItemUnitPrice, calculateLineTotal, formatIQD } from '../../utils/pricing';
import { useCartStore } from '../../stores/cartStore';

interface ProductDetailSheetProps {
  product: ProductDTO | null;
  editingCartItem?: CartItem | null;
  onClose: () => void;
}

export function ProductDetailSheet({
  product,
  editingCartItem,
  onClose,
}: ProductDetailSheetProps) {
  const addItem = useCartStore((s) => s.addItem);
  const replaceItem = useCartStore((s) => s.replaceItem);
  const triggerFlyAnimation = useCartStore((s) => s.triggerFlyAnimation);
  const imageWrapRef = useRef<HTMLDivElement | null>(null);

  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(undefined);
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!product) return;

    if (editingCartItem) {
      setSelectedVariantId(editingCartItem.variantId);
      setSelectedAddonIds(editingCartItem.addons.map((a) => a.id));
      setNotes(editingCartItem.notes);
      setQuantity(editingCartItem.quantity);
      return;
    }

    const defaultVariant =
      product.variants.find((v) => v.isDefault) || product.variants[0];
    setSelectedVariantId(defaultVariant?.id);
    setSelectedAddonIds([]);
    setNotes('');
    setQuantity(1);
  }, [product, editingCartItem]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  const activeVariant = useMemo(
    () => product?.variants.find((v) => v.id === selectedVariantId),
    [product, selectedVariantId]
  );

  const selectedAddons: CartAddonSelection[] = useMemo(() => {
    if (!product) return [];
    return product.addons
      .filter((pa) => selectedAddonIds.includes(pa.addon.id))
      .map((pa) => ({
        id: pa.addon.id,
        name: pa.addon.name,
        price: pa.addon.price,
      }));
  }, [product, selectedAddonIds]);

  const unitPrice = product
    ? calculateItemUnitPrice(
        product.price,
        activeVariant?.priceDelta ?? 0,
        activeVariant?.priceOverride ?? null
      )
    : 0;

  const totalPrice = calculateLineTotal(
    unitPrice,
    selectedAddons.map((a) => a.price),
    quantity
  );

  const toggleAddon = (addonId: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(addonId) ? prev.filter((id) => id !== addonId) : [...prev, addonId]
    );
  };

  const handleSubmit = () => {
    if (!product || !product.isAvailable) return;

    if (!editingCartItem) {
      const rect = imageWrapRef.current?.getBoundingClientRect();
      if (rect) {
        triggerFlyAnimation({
          imageUrl: product.imageUrl,
          visualKey: product.visualKey,
          title: product.name,
          fromX: rect.left + rect.width / 2,
          fromY: rect.top + rect.height / 2,
          size: 56,
        });
      }
      addItem(
        {
          productId: product.id,
          name: product.name,
          imageUrl: product.imageUrl,
          visualKey: product.visualKey,
          basePrice: product.price,
          variantId: activeVariant?.id,
          variantName: activeVariant?.name,
          unitPrice,
          addons: selectedAddons,
          notes: notes.trim(),
        },
        quantity
      );
    } else {
      replaceItem(editingCartItem.signature, {
        productId: product.id,
        name: product.name,
        imageUrl: product.imageUrl,
        visualKey: product.visualKey,
        basePrice: product.price,
        variantId: activeVariant?.id,
        variantName: activeVariant?.name,
        unitPrice,
        addons: selectedAddons,
        notes: notes.trim(),
        quantity,
      });
    }

    onClose();
  };

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 100 || info.velocity.y > 450) {
      onClose();
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {product && (
        <div
          className="fixed inset-0 z-40 flex items-end md:items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sheet-dish-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-[6px]"
          />

          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={SHEET_SPRING}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.45 }}
            onDragEnd={handleDragEnd}
            className="relative z-10 flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-[24px] bg-white shadow-2xl md:max-w-lg md:rounded-[24px]"
          >
            {/* Mobile Drag Handle + Close Button */}
            <div className="flex shrink-0 items-center justify-between px-4 pt-2.5 pb-2 border-b border-[#F1F1F1]">
              <div className="w-9" />
              <div className="h-1.5 w-11 rounded-full bg-gray-300 md:hidden" />
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق التفاصيل"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F9FAFB] text-[#4B5563] hover:bg-gray-200 hover:text-[#111827] transition-colors"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y no-scrollbar px-4 py-3 space-y-3.5">
              {/* Top Dish Overview */}
              <div className="flex gap-3 items-start">
                <div ref={imageWrapRef} className="w-20 sm:w-24 shrink-0">
                  <DishMedia
                    imageUrl={product.imageUrl}
                    visualKey={product.visualKey}
                    name={product.name}
                    aspectClassName="aspect-[3/4]"
                    sizes="96px"
                    width={240}
                    height={320}
                    priority
                    enableHoverZoom={false}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <h2
                    id="sheet-dish-title"
                    className="text-base sm:text-lg font-extrabold text-[#111827] leading-snug"
                  >
                    {product.name}
                  </h2>
                  <p className="mt-0.5 text-xs font-normal text-[#6B7280] leading-relaxed">
                    {product.description}
                  </p>
                  {product.ingredients && (
                    <p className="mt-1 text-[11px] text-[#6B7280] leading-snug">
                      <span className="font-bold text-[#374151]">المكونات: </span>
                      {product.ingredients}
                    </p>
                  )}
                  <p className="mt-1.5 text-sm sm:text-base font-extrabold text-[#C9182B] tabular-nums">
                    {formatIQD(unitPrice)}
                  </p>
                </div>
              </div>

              {/* Dynamic Variants */}
              {product.variants.length > 0 && (
                <section className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs sm:text-sm font-bold text-[#111827]">
                      {product.variants[0]?.groupName || 'الحجم والخيارات'}
                    </h3>
                    <span className="text-[11px] font-bold text-[#C9182B]">اختيار إلزامي</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {product.variants.map((variant) => {
                      const isSelected = variant.id === selectedVariantId;
                      const variantPrice = calculateItemUnitPrice(
                        product.price,
                        variant.priceDelta,
                        variant.priceOverride
                      );
                      return (
                        <button
                          key={variant.id}
                          type="button"
                          onClick={() => setSelectedVariantId(variant.id)}
                          aria-pressed={isSelected}
                          className={`flex items-center justify-between gap-1.5 rounded-[12px] border px-3 py-2.5 text-right transition-colors ${
                            isSelected
                              ? 'border-[#C9182B] bg-[#C9182B]/5 text-[#111827]'
                              : 'border-[#F1F1F1] bg-[#F9FAFB] text-[#374151] hover:border-gray-300'
                          }`}
                        >
                          <span className="text-xs font-bold leading-tight">{variant.name}</span>
                          <span className="text-xs font-bold text-[#C9182B] tabular-nums shrink-0">
                            {formatIQD(variantPrice)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Dynamic Addons */}
              {product.addons.length > 0 && (
                <section className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs sm:text-sm font-bold text-[#111827]">إضافات وتخصيص</h3>
                    <span className="text-[11px] text-[#6B7280]">اختياري</span>
                  </div>
                  <div className="divide-y divide-[#F1F1F1] rounded-[12px] border border-[#F1F1F1] bg-[#F9FAFB]">
                    {product.addons.map(({ addon }) => {
                      const checked = selectedAddonIds.includes(addon.id);
                      return (
                        <button
                          key={addon.id}
                          type="button"
                          onClick={() => toggleAddon(addon.id)}
                          aria-pressed={checked}
                          className="flex w-full items-center justify-between px-3 py-2.5 text-right hover:bg-white/70 transition-colors"
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`flex h-4.5 w-4.5 items-center justify-center rounded-md border transition-colors ${
                                checked
                                  ? 'border-[#C9182B] bg-[#C9182B] text-white'
                                  : 'border-gray-300 bg-white'
                              }`}
                            >
                              {checked && <Check className="h-3 w-3" aria-hidden="true" />}
                            </span>
                            <span className="text-xs font-bold text-[#111827]">{addon.name}</span>
                          </div>
                          <span className="text-xs font-bold text-[#6B7280] tabular-nums">
                            {addon.price > 0 ? `+${formatIQD(addon.price)}` : 'مجاني'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Customer Notes */}
              <section className="space-y-1.5">
                <label htmlFor="dish-notes" className="block text-xs sm:text-sm font-bold text-[#111827]">
                  ملاحظات إضافية للمطبخ
                </label>
                <textarea
                  id="dish-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="مثال: بدون بصل، صوص جانبي، استواء زيادة..."
                  className="w-full resize-none rounded-[12px] border border-[#F1F1F1] bg-[#F9FAFB] px-3 py-2 text-xs text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#C9182B] focus:bg-white focus:outline-none"
                />
              </section>
            </div>

            {/* Fixed Sheet Footer */}
            <div className="flex shrink-0 items-center gap-2.5 border-t border-[#F1F1F1] bg-white px-4 py-2.5 pb-safe">
              <div className="flex h-11 items-center gap-1.5 rounded-[12px] border border-[#F1F1F1] bg-[#F9FAFB] px-1.5">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(50, q + 1))}
                  aria-label="زيادة الكمية"
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-[#111827] shadow-xs hover:text-[#C9182B]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="min-w-[1.5rem] text-center text-sm font-bold text-[#111827] tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="تقليل الكمية"
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-[#111827] shadow-xs hover:text-[#C9182B]"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                disabled={!product.isAvailable}
                onClick={handleSubmit}
                className="flex h-11 flex-1 items-center justify-between rounded-[12px] bg-[#C9182B] px-4 text-sm font-bold text-white shadow-[0_6px_18px_rgba(201,24,43,0.28)] hover:bg-[#A91020] disabled:bg-gray-300 transition-colors"
              >
                <span>
                  {!product.isAvailable
                    ? 'غير متوفر حالياً'
                    : editingCartItem
                      ? 'حفظ التعديلات'
                      : 'أضف إلى السلة'}
                </span>
                <span className="tabular-nums">{formatIQD(totalPrice)}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
      </AnimatePresence>
    </MotionConfig>
  );
}
