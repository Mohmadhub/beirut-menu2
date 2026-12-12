import { memo, useRef } from 'react';
import { Minus, Plus, SlidersHorizontal } from 'lucide-react';
import type { ProductDTO } from '../../types/menu';
import { formatIQD } from '../../utils/pricing';
import { DishMedia } from './DishMedia';
import { buildCartSignature, useCartStore } from '../../stores/cartStore';

interface ProductCardProps {
  product: ProductDTO;
  oldPrice?: number;
  badge?: string;
  priority?: boolean;
  onOpenDetail: (product: ProductDTO) => void;
}

const NEW_PRODUCT_SLUGS = new Set(['coca-cola-drink', 'laban-drink']);

export const ProductCard = memo(function ProductCard({
  product,
  oldPrice,
  badge,
  priority = false,
  onOpenDetail,
}: ProductCardProps) {
  const mediaContainerRef = useRef<HTMLDivElement | null>(null);
  const simpleSignature = buildCartSignature(product.id, undefined, [], '');
  const simpleQty = useCartStore(
    (s) => s.items.find((i) => i.signature === simpleSignature)?.quantity ?? 0
  );
  const addItem = useCartStore((s) => s.addItem);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const triggerFlyAnimation = useCartStore((s) => s.triggerFlyAnimation);

  const hasMandatoryOptions =
    product.requiresCustomization || product.variants.some((v) => v.isRequired);

  const resolvedBadge = badge ?? (NEW_PRODUCT_SLUGS.has(product.slug) ? 'جديد' : undefined);

  const launchFly = () => {
    const rect = mediaContainerRef.current?.getBoundingClientRect();
    if (!rect) return;
    triggerFlyAnimation({
      imageUrl: product.imageUrl,
      visualKey: product.visualKey,
      title: product.name,
      fromX: rect.left + rect.width / 2,
      fromY: rect.top + rect.height / 2,
      size: Math.min(64, rect.width * 0.45),
    });
  };

  const handleQuickAdd = () => {
    if (!product.isAvailable) return;
    if (hasMandatoryOptions) {
      onOpenDetail(product);
      return;
    }

    launchFly();
    addItem({
      productId: product.id,
      name: product.name,
      imageUrl: product.imageUrl,
      visualKey: product.visualKey,
      basePrice: product.price,
      unitPrice: product.price,
      addons: [],
      notes: '',
    });
  };

  const handleIncrement = () => {
    if (!product.isAvailable) return;
    launchFly();
    updateQuantity(simpleSignature, simpleQty + 1);
  };

  const handleDecrement = () => {
    updateQuantity(simpleSignature, simpleQty - 1);
  };

  return (
    <article
      data-testid={`product-card-${product.slug}`}
      className={`group flex items-stretch justify-between gap-3.5 sm:gap-5 py-4 first:pt-3.5 last:pb-3.5 ${
        !product.isAvailable ? 'opacity-65' : ''
      }`}
    >
      {/* Right Side (RTL): Title, Description, Price & Thumb-Friendly Action */}
      <div className="flex min-w-0 flex-1 flex-col justify-between text-right">
        <button
          type="button"
          onClick={() => onOpenDetail(product)}
          className="block w-full rounded-[10px] text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9182B]"
        >
          <h3 className="text-[15px] sm:text-[17px] font-extrabold text-[#111827] leading-snug">
            {product.name}
          </h3>
          {(product.description || product.ingredients) && (
            <p className="mt-1 text-xs sm:text-[13px] font-normal text-[#6B7280] leading-relaxed line-clamp-2">
              {product.description || product.ingredients}
            </p>
          )}
        </button>

        <div className="mt-3 flex items-center justify-between gap-3 pt-1">
          <div className="flex min-w-0 flex-wrap items-baseline gap-2">
            <span className="text-[14px] sm:text-[16px] font-extrabold text-[#C9182B] tabular-nums whitespace-nowrap">
              {formatIQD(product.price)}
            </span>
            {typeof oldPrice === 'number' && oldPrice > product.price && (
              <span className="text-xs font-medium text-[#9CA3AF] line-through tabular-nums whitespace-nowrap">
                {formatIQD(oldPrice)}
              </span>
            )}
          </div>

          {!product.isAvailable ? (
            <span className="shrink-0 text-xs font-bold text-[#9CA3AF]">غير متوفر</span>
          ) : !hasMandatoryOptions && simpleQty > 0 ? (
            <div
              dir="ltr"
              className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-[#C9182B] px-1.5 text-white shadow-[0_4px_12px_rgba(201,24,43,0.22)]"
            >
              <button
                type="button"
                onClick={handleDecrement}
                aria-label={`إنقاص كمية ${product.name}`}
                className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-[#A91020] active:scale-90 transition-[background-color,transform]"
              >
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="min-w-[1.25rem] text-center text-xs font-extrabold tabular-nums">
                {simpleQty}
              </span>
              <button
                type="button"
                onClick={handleIncrement}
                aria-label={`زيادة كمية ${product.name}`}
                className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-[#A91020] active:scale-90 transition-[background-color,transform]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : hasMandatoryOptions ? (
            <button
              type="button"
              onClick={handleQuickAdd}
              aria-label={`تخصيص ${product.name}`}
              data-testid={`product-action-${product.slug}`}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-[#C9182B]/30 bg-[#FFF5F5] px-3.5 text-xs font-extrabold text-[#C9182B] hover:bg-[#C9182B] hover:text-white active:scale-95 transition-[background-color,color,transform]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تخصيص</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleQuickAdd}
              aria-label={`إضافة ${product.name}`}
              data-testid={`product-action-${product.slug}`}
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-[#C9182B] px-4 text-xs font-extrabold text-white shadow-[0_4px_12px_rgba(201,24,43,0.22)] hover:bg-[#A91020] active:scale-95 transition-[background-color,transform]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>إضافة</span>
            </button>
          )}
        </div>
      </div>

      {/* Left Side (RTL): Fixed 3:4 Rounded Food Image + Optional Compact Badge */}
      <button
        type="button"
        onClick={() => onOpenDetail(product)}
        aria-label={`عرض تفاصيل ${product.name}`}
        className="relative w-28 sm:w-[132px] shrink-0 self-center rounded-[16px] active:scale-[0.98] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9182B]"
      >
        <div ref={mediaContainerRef} className="w-full">
          <DishMedia
            imageUrl={product.imageUrl}
            visualKey={product.visualKey}
            name={product.name}
            aspectClassName="aspect-[3/4]"
            sizes="(max-width: 640px) 112px, 132px"
            width={360}
            height={480}
            priority={priority}
            showFallbackLabel={false}
            className="rounded-[16px]"
          />
        </div>
        {resolvedBadge && (
          <span className="pointer-events-none absolute top-1.5 right-1.5 z-10 rounded-full bg-[#C9182B] px-2 py-0.5 text-[10px] font-extrabold text-white shadow-xs ring-1 ring-white">
            {resolvedBadge}
          </span>
        )}
      </button>
    </article>
  );
});
