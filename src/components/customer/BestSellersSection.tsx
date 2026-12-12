import { memo, useRef, useState } from 'react';
import { Check, Flame, Plus } from 'lucide-react';
import type { ProductDTO } from '../../types/menu';
import {
  resolveQuickAddSelection,
  type RankedBestSeller,
} from '../../utils/bestSellers';
import { formatIQD } from '../../utils/pricing';
import { useCartStore } from '../../stores/cartStore';
import { DishMedia } from './DishMedia';
import { shouldUsePriorityImage } from '../../utils/imageOptimization';

interface BestSellersSectionProps {
  items: RankedBestSeller[];
  onOpenDetail: (product: ProductDTO) => void;
}

export const BestSellersSection = memo(function BestSellersSection({
  items,
  onOpenDetail,
}: BestSellersSectionProps) {
  const addItem = useCartStore((s) => s.addItem);
  const triggerFlyAnimation = useCartStore((s) => s.triggerFlyAnimation);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const mediaRefs = useRef<Record<string, HTMLDivElement | null>>({});

  if (items.length === 0) return null;

  const handleQuickAdd = (product: ProductDTO) => {
    if (!product.isAvailable) return;

    const selection = resolveQuickAddSelection(product);
    const mediaEl = mediaRefs.current[product.id];
    const rect = mediaEl?.getBoundingClientRect();
    if (rect) {
      triggerFlyAnimation({
        imageUrl: product.imageUrl,
        visualKey: product.visualKey,
        title: product.name,
        fromX: rect.left + rect.width / 2,
        fromY: rect.top + rect.height / 2,
        size: Math.min(60, rect.width * 0.45),
      });
    }

    addItem(
      {
        productId: product.id,
        name: product.name,
        imageUrl: product.imageUrl,
        visualKey: product.visualKey,
        basePrice: product.price,
        variantId: selection.variantId,
        variantName: selection.variantName,
        unitPrice: selection.unitPrice,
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
    <section
      data-category-section="best-sellers"
      data-testid="best-sellers-section"
      aria-label="الأكثر مبيعاً"
      className="scroll-mt-[136px]"
    >
      <div className="mb-3.5 flex items-center justify-between border-b border-[#F1F1F1] pb-2">
        <div className="flex items-center gap-2">
          <Flame className="h-5 w-5 text-[#C9182B]" aria-hidden="true" />
          <h2 className="text-[18px] sm:text-[20px] font-extrabold text-[#111827]">
            الأكثر مبيعاً
          </h2>
        </div>
        <span className="text-xs font-bold text-[#6B7280] tabular-nums">
          أفضل {items.length} أطباق
        </span>
      </div>

      <div className="flex gap-3 overflow-x-auto overscroll-x-contain no-scrollbar snap-x snap-mandatory touch-pan-x pb-1">
        {items.map(({ product, rank, rankLabel }, idx) => {
          const selection = resolveQuickAddSelection(product);
          const isJustAdded = justAddedId === product.id;

          return (
            <article
              key={product.id}
              data-testid={`best-seller-card-${rank}`}
              className="group relative flex w-[148px] sm:w-[200px] md:w-auto md:flex-1 shrink-0 snap-start flex-col rounded-[16px] border border-[#F1F1F1] bg-white p-2.5 sm:p-3 shadow-[0_4px_20px_rgba(0,0,0,0.04)]"
            >
              <div
                ref={(el) => {
                  mediaRefs.current[product.id] = el;
                }}
                className="relative w-full"
              >
                <button
                  type="button"
                  onClick={() => onOpenDetail(product)}
                  aria-label={`عرض تفاصيل ${product.name}`}
                  className="block w-full rounded-[12px] text-right active:scale-[0.98] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9182B]"
                >
                  <DishMedia
                    imageUrl={product.imageUrl}
                    visualKey={product.visualKey}
                    name={product.name}
                    aspectClassName="aspect-[4/5]"
                    sizes="(max-width: 640px) 148px, 200px"
                    width={360}
                    height={450}
                    priority={shouldUsePriorityImage({ isBestSeller: true, index: idx })}
                    showFallbackLabel={false}
                    className="rounded-[12px]"
                  />
                </button>

                <span
                  data-testid={`best-seller-rank-${rank}`}
                  className="pointer-events-none absolute top-1.5 right-1.5 z-10 rounded-full bg-[#C9182B] px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[11px] font-extrabold text-white shadow-[0_2px_8px_rgba(201,24,43,0.3)] ring-1 ring-white/90"
                >
                  {rankLabel}
                </span>

                <button
                  type="button"
                  onClick={() => handleQuickAdd(product)}
                  aria-label={`إضافة ${product.name} سريعاً`}
                  data-testid={`best-seller-quick-add-${rank}`}
                  className="absolute bottom-1.5 left-1.5 z-10 flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-[#C9182B] text-white shadow-[0_4px_12px_rgba(201,24,43,0.34)] ring-2 ring-white hover:bg-[#A91020] active:scale-90 transition-[background-color,transform]"
                >
                  {isJustAdded ? (
                    <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                  ) : (
                    <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenDetail(product)}
                className="mt-2 flex flex-1 flex-col text-right focus-visible:outline-none"
              >
                <h3 className="line-clamp-2 text-[12px] sm:text-[14px] font-bold text-[#111827] leading-snug">
                  {product.name}
                </h3>
                <p className="mt-auto pt-1 text-[12px] sm:text-[14px] font-extrabold text-[#C9182B] tabular-nums">
                  {formatIQD(selection.unitPrice)}
                </p>
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
});
