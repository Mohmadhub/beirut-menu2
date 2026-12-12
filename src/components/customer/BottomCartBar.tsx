import { useEffect, useRef } from 'react';
import { ShoppingBag, ChevronLeft } from 'lucide-react';
import { selectCartCount, selectCartSubtotal, useCartStore } from '../../stores/cartStore';
import { formatIQD } from '../../utils/pricing';

interface BottomCartBarProps {
  onOpenCart: () => void;
}

export function BottomCartBar({ onOpenCart }: BottomCartBarProps) {
  const count = useCartStore((s) => selectCartCount(s.items));
  const subtotal = useCartStore((s) => selectCartSubtotal(s.items));
  const cartBounceKey = useCartStore((s) => s.cartBounceKey);
  const btnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const el = btnRef.current;
    if (cartBounceKey <= 0 || count <= 0 || !el || typeof el.animate !== 'function') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    el.animate(
      [
        { transform: 'scale(1)' },
        { transform: 'scale(1.035)' },
        { transform: 'scale(0.985)' },
        { transform: 'scale(1)' },
      ],
      { duration: 280, easing: 'ease-out' }
    );
  }, [cartBounceKey, count]);

  if (count === 0) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 px-4 pb-safe pt-2 md:hidden pointer-events-none">
      <button
        ref={btnRef}
        type="button"
        onClick={onOpenCart}
        data-testid="bottom-cart-bar"
        className="pointer-events-auto flex h-13 w-full items-center justify-between rounded-[16px] bg-[#C9182B] px-4 text-white shadow-[0_8px_24px_rgba(201,24,43,0.35)] active:scale-[0.98] transition-[background-color,transform] hover:bg-[#A91020]"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15">
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="text-xs font-bold tabular-nums">
            {count} {count === 1 ? 'صنف' : 'أصناف'}
          </span>
          <span aria-hidden="true" className="text-white/60">·</span>
          <span className="text-sm font-extrabold tabular-nums">{formatIQD(subtotal)}</span>
        </div>

        <div className="flex items-center gap-1 text-xs font-extrabold">
          <span>عرض السلة</span>
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </div>
      </button>
    </div>
  );
}
