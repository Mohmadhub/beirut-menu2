import { useEffect, type RefObject } from 'react';
import { LayoutDashboard, LogIn, LogOut, ShoppingBag, User } from 'lucide-react';
import { useCartStore, selectCartCount } from '../../stores/cartStore';
import type { AuthUserDTO } from '../../hooks/useAuth';
import type { RestaurantSettingsDTO } from '../../types/menu';
import { resolveOptimizedImage } from '../../utils/imageOptimization';

interface HeaderProps {
  settings?: RestaurantSettingsDTO;
  cartIconRef: RefObject<HTMLButtonElement | null>;
  user: AuthUserDTO | null;
  onOpenCart: () => void;
  onOpenAuth: () => void;
  onLogout: () => Promise<void>;
  onNavigateAdmin: () => void;
  onNavigateHome: () => void;
}

export function Header({
  settings,
  cartIconRef,
  user,
  onOpenCart,
  onOpenAuth,
  onLogout,
  onNavigateAdmin,
  onNavigateHome,
}: HeaderProps) {
  const count = useCartStore((s) => selectCartCount(s.items));
  const cartBounceKey = useCartStore((s) => s.cartBounceKey);

  useEffect(() => {
    const el = cartIconRef.current;
    if (cartBounceKey <= 0 || !el || typeof el.animate !== 'function') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    el.animate(
      [
        { transform: 'scale(1)' },
        { transform: 'scale(1.22)' },
        { transform: 'scale(0.94)' },
        { transform: 'scale(1.06)' },
        { transform: 'scale(1)' },
      ],
      { duration: 360, easing: 'ease-out' }
    );
  }, [cartBounceKey, cartIconRef]);

  const restaurantName = settings?.nameAr || 'مطعم بيروت';
  const rawLogoUrl = settings?.logoUrl || '/assets/aistudio/image_96bd9560.png';
  const logoImg = resolveOptimizedImage(rawLogoUrl, 'logo');

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-[#F1F1F1] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-2 px-4">
        <button
          type="button"
          onClick={onNavigateHome}
          className="flex min-w-0 items-center gap-2.5 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9182B] rounded-xl"
        >
          <img
            src={logoImg.src}
            srcSet={logoImg.srcSet}
            sizes={logoImg.sizes}
            alt={restaurantName}
            width={40}
            height={40}
            loading="eager"
            decoding="async"
            fetchPriority="high"
            referrerPolicy="no-referrer"
            className="h-10 w-10 shrink-0 rounded-[10px] object-cover shadow-sm"
          />
          <h1 className="truncate text-[16px] sm:text-[18px] font-extrabold text-[#111827] leading-tight">
            {restaurantName}
          </h1>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {user?.role === 'ADMIN' && (
            <button
              type="button"
              onClick={onNavigateAdmin}
              data-testid="header-admin-button"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#111827] px-2.5 sm:px-3 text-xs font-extrabold text-white hover:bg-[#1F2937] transition-colors whitespace-nowrap"
            >
              <LayoutDashboard className="h-3.5 w-3.5 text-[#F87171]" aria-hidden="true" />
              <span>لوحة التحكم</span>
            </button>
          )}

          {user ? (
            <>
              <button
                type="button"
                onClick={onOpenAuth}
                aria-label="حسابي"
                data-testid="header-auth-button"
                className="inline-flex h-10 max-w-[116px] sm:max-w-[160px] items-center gap-1.5 rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-2.5 text-xs font-bold text-[#111827] hover:border-[#C9182B]/40 transition-colors"
              >
                <User className="h-3.5 w-3.5 shrink-0 text-[#C9182B]" aria-hidden="true" />
                <span className="truncate">{user.displayName || user.username}</span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                aria-label="تسجيل الخروج"
                data-testid="header-logout-button"
                className="hidden sm:inline-flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-xs font-bold text-[#6B7280] hover:bg-red-50 hover:text-[#C9182B] transition-colors whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>تسجيل الخروج</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              aria-label="تسجيل الدخول / حسابي"
              data-testid="header-auth-button"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-2.5 sm:px-3 text-xs font-bold text-[#374151] hover:border-[#C9182B]/40 hover:text-[#111827] transition-colors whitespace-nowrap"
            >
              <LogIn className="h-3.5 w-3.5 text-[#C9182B]" aria-hidden="true" />
              <span>تسجيل الدخول</span>
            </button>
          )}

          <button
            ref={cartIconRef}
            type="button"
            onClick={onOpenCart}
            aria-label={`عرض السلة (${count} أصناف)`}
            data-testid="header-cart-button"
            className="relative inline-flex h-10 min-w-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#F9FAFB] px-3 text-[#111827] border border-[#F1F1F1] hover:border-[#C9182B]/40 active:scale-95 transition-[border-color,transform]"
          >
            <ShoppingBag className="h-5 w-5 text-[#C9182B]" aria-hidden="true" />
            <span className="text-xs font-bold tabular-nums">{count}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
