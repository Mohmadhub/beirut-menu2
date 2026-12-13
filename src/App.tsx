import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Header } from './components/customer/Header';
import { FlyingItemLayer } from './components/customer/FlyingItemLayer';
import { BottomCartBar } from './components/customer/BottomCartBar';
import { MenuPage } from './features/menu/MenuPage';
import { useMenuData } from './hooks/useMenuData';
import { useAuth } from './hooks/useAuth';
import { useCartStore } from './stores/cartStore';
import type { CartItem, ProductDTO } from './types/menu';

const ProductDetailSheet = lazy(() =>
  import('./components/customer/ProductDetailSheet').then((m) => ({
    default: m.ProductDetailSheet,
  }))
);
const AuthModal = lazy(() =>
  import('./components/auth/AuthModal').then((m) => ({
    default: m.AuthModal,
  }))
);
const CartPage = lazy(() =>
  import('./features/cart/CartPage').then((m) => ({
    default: m.CartPage,
  }))
);
const CheckoutPage = lazy(() =>
  import('./features/checkout/CheckoutPage').then((m) => ({
    default: m.CheckoutPage,
  }))
);
const AdminPage = lazy(() =>
  import('./features/admin/AdminPage').then((m) => ({
    default: m.AdminPage,
  }))
);

type AppRoute = '/' | '/cart' | '/checkout' | '/admin';

function resolvePathRoute(pathname: string): AppRoute {
  if (pathname.startsWith('/admin')) return '/admin';
  if (pathname.startsWith('/checkout')) return '/checkout';
  if (pathname.startsWith('/cart')) return '/cart';
  return '/';
}

function RouteFallback() {
  return (
    <main className="flex min-h-[60vh] items-center justify-center bg-white">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#F1F1F1] border-t-[#C9182B]" />
    </main>
  );
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    resolvePathRoute(window.location.pathname)
  );
  const [selectedProduct, setSelectedProduct] = useState<ProductDTO | null>(null);
  const [editingCartItem, setEditingCartItem] = useState<CartItem | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authHint, setAuthHint] = useState<string | null>(null);
  const [accessDeniedNotice, setAccessDeniedNotice] = useState<string | null>(null);
  const cartIconRef = useRef<HTMLButtonElement | null>(null);

  const { data: menuData, loading, error, reload } = useMenuData();
  const {
    user,
    loading: authLoading,
    submitting: authSubmitting,
    error: authError,
    login,
    register,
    logout,
    clearError: clearAuthError,
  } = useAuth();

  useEffect(() => {
    useCartStore.getState().clearCart();
    try {
      const raw = localStorage.getItem('beirut-restaurant-cart-v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.state) {
          parsed.state.items = [];
          localStorage.setItem('beirut-restaurant-cart-v1', JSON.stringify(parsed));
        }
      }
    } catch {}
  }, []);

  const navigate = useCallback(
    (next: AppRoute, options?: { replace?: boolean }) => {
      if (next === '/admin' && (!user || user.role !== 'ADMIN')) {
        if (window.location.pathname !== '/') {
          window.history.replaceState({}, '', '/');
        }
        setRoute('/');
        if (!user) {
          setAuthHint('يرجى تسجيل الدخول بحساب الإدارة للوصول إلى لوحة التحكم.');
          setAuthModalOpen(true);
        } else {
          setAccessDeniedNotice('هذه الصفحة مخصصة لإدارة المطعم فقط.');
        }
        return;
      }

      if (window.location.pathname !== next) {
        if (options?.replace) {
          window.history.replaceState({}, '', next);
        } else {
          window.history.pushState({}, '', next);
        }
      }
      setRoute(next);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    },
    [user]
  );

  useEffect(() => {
    const onPopState = () => {
      setRoute(resolvePathRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Preload ProductDetailSheet during idle time so tapping any dish opens the sheet instantly
  useEffect(() => {
    const preloadSheet = () => {
      import('./components/customer/ProductDetailSheet');
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(preloadSheet, { timeout: 2000 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(preloadSheet, 1200);
    return () => window.clearTimeout(timer);
  }, []);

  // Protect /admin route strictly: guests and regular USER accounts are redirected to '/'
  useEffect(() => {
    if (authLoading) return;
    if (route === '/admin' && (!user || user.role !== 'ADMIN')) {
      window.history.replaceState({}, '', '/');
      setRoute('/');
      if (!user) {
        setAuthHint('يرجى تسجيل الدخول بحساب الإدارة للوصول إلى لوحة التحكم.');
        setAuthModalOpen(true);
      } else {
        setAccessDeniedNotice('هذه الصفحة مخصصة لإدارة المطعم فقط.');
      }
    }
  }, [authLoading, route, user]);

  useEffect(() => {
    if (!accessDeniedNotice) return;
    const timer = window.setTimeout(() => setAccessDeniedNotice(null), 4500);
    return () => window.clearTimeout(timer);
  }, [accessDeniedNotice]);

  const handleOpenProduct = useCallback((prod: ProductDTO) => {
    setEditingCartItem(null);
    setSelectedProduct(prod);
  }, []);

  const handleCloseSheet = useCallback(() => {
    setSelectedProduct(null);
    setEditingCartItem(null);
  }, []);

  if (route === '/admin') {
    if (authLoading || !user || user.role !== 'ADMIN') {
      return (
        <main className="flex min-h-screen items-center justify-center bg-white">
          <p className="text-sm font-bold text-[#6B7280]">جاري التحقق من الصلاحيات...</p>
        </main>
      );
    }

    return (
      <Suspense fallback={<RouteFallback />}>
        <AdminPage
          user={user}
          onBackToMenu={() => navigate('/')}
          onLogout={async () => {
            if (window.location.pathname !== '/') {
              window.history.replaceState({}, '', '/');
            }
            setRoute('/');
            window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
            await logout();
          }}
          onMenuMutated={reload}
        />
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen bg-white text-[#111827]">
      {route !== '/cart' && (
        <Header
          settings={menuData?.settings}
          cartIconRef={cartIconRef}
          user={user}
          onOpenCart={() => navigate('/cart')}
          onOpenAuth={() => {
            setAuthHint(null);
            setAuthModalOpen(true);
          }}
          onLogout={logout}
          onNavigateAdmin={() => navigate('/admin')}
          onNavigateHome={() => navigate('/')}
        />
      )}

      {accessDeniedNotice && (
        <div className="mx-auto max-w-6xl px-4 pt-3">
          <div
            role="alert"
            data-testid="admin-redirect-notice"
            className="flex items-center justify-between gap-3 rounded-[14px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs font-bold text-[#991B1B]"
          >
            <span>{accessDeniedNotice}</span>
            <button
              type="button"
              onClick={() => setAccessDeniedNotice(null)}
              className="text-[#991B1B] underline"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}

      {route === '/' && (
        <MenuPage
          data={menuData}
          loading={loading}
          error={error}
          onRetry={reload}
          onOpenProduct={handleOpenProduct}
        />
      )}

      {route === '/cart' && (
        <Suspense fallback={<RouteFallback />}>
          <CartPage
            products={menuData?.products ?? []}
            categories={menuData?.categories ?? []}
            offers={menuData?.offers ?? []}
            branches={menuData?.branches ?? []}
            onBackToMenu={() => navigate('/')}
            onProceedCheckout={() => navigate('/checkout')}
            onEditCartItem={(prod, cartItem) => {
              setEditingCartItem(cartItem);
              setSelectedProduct(prod);
            }}
          />
        </Suspense>
      )}

      {route === '/checkout' && (
        <Suspense fallback={<RouteFallback />}>
          <CheckoutPage
            menuData={menuData}
            onBackToCart={() => navigate('/cart')}
            onBackToMenu={() => navigate('/')}
          />
        </Suspense>
      )}

      {route === '/' && (
        <BottomCartBar onOpenCart={() => navigate('/cart')} />
      )}

      <FlyingItemLayer cartIconRef={cartIconRef} />

      {selectedProduct && (
        <Suspense fallback={null}>
          <ProductDetailSheet
            product={selectedProduct}
            editingCartItem={editingCartItem}
            onClose={handleCloseSheet}
          />
        </Suspense>
      )}

      {authModalOpen && (
        <Suspense fallback={null}>
          <AuthModal
            open={authModalOpen}
            user={user}
            submitting={authSubmitting}
            serverError={authError}
            hintMessage={authHint}
            onClose={() => {
              setAuthModalOpen(false);
              setAuthHint(null);
            }}
            onLogin={login}
            onRegister={register}
            onLogout={logout}
            onOpenAdmin={() => {
              if (window.location.pathname !== '/admin') {
                window.history.pushState({}, '', '/admin');
              }
              setRoute('/admin');
              window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
            }}
            onClearError={clearAuthError}
          />
        </Suspense>
      )}
    </div>
  );
}
