import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  LayoutDashboard,
  LogOut,
  Package,
  Plus,
  Settings,
  ShoppingBag,
  Tag,
  Trash2,
  FolderKanban,
  Pencil,
  Store,
} from 'lucide-react';
import type { AuthUserDTO } from '../../hooks/useAuth';
import { apiFetch, safeReadJson } from '../../lib/apiClient';
import type {
  AddonDTO,
  BranchDTO,
  CategoryDTO,
  DeliveryZoneDTO,
  OfferDTO,
  OrderDTO,
  OrderStatus,
  ProductDTO,
  RestaurantSettingsDTO,
} from '../../types/menu';
import { getFallbackMenuData } from '../../data/fallbackMenu';
import { formatIQD } from '../../utils/pricing';
import { resolveOptimizedImage } from '../../utils/imageOptimization';
import { ProductFormModal } from './ProductFormModal';
import { BranchesAdminTab } from './BranchesAdminTab';

type AdminTab =
  | 'overview'
  | 'orders'
  | 'products'
  | 'categories'
  | 'branches'
  | 'offers'
  | 'settings';

interface DashboardPayload {
  stats: {
    todayOrdersCount: number;
    todaySales: number;
    totalOrdersCount: number;
    newOrdersCount: number;
    preparingOrdersCount: number;
    completedOrdersCount: number;
    topDishes: { productName: string; totalQty: number; totalRevenue: number }[];
  };
  orders: OrderDTO[];
  products: ProductDTO[];
  categories: CategoryDTO[];
  addons: AddonDTO[];
  offers: OfferDTO[];
  settings: RestaurantSettingsDTO;
  branches: BranchDTO[];
  deliveryZones: DeliveryZoneDTO[];
}

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  new: 'جديد',
  reviewed: 'تمت المراجعة',
  preparing: 'قيد التحضير',
  ready: 'جاهز',
  out_for_delivery: 'خرج للتوصيل',
  completed: 'مكتمل',
  cancelled: 'ملغي',
};

interface AdminPageProps {
  user: AuthUserDTO;
  onBackToMenu: () => void;
  onLogout: () => Promise<void>;
  onMenuMutated: () => Promise<void>;
}

export function AdminPage({ user, onBackToMenu, onLogout, onMenuMutated }: AdminPageProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  // Product modal state
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductDTO | null>(null);

  // Category & Addon quick forms
  const [newCatName, setNewCatName] = useState('');
  const [newAddonName, setNewAddonName] = useState('');
  const [newAddonPrice, setNewAddonPrice] = useState('500');

  // Offer quick form
  const [offerTitle, setOfferTitle] = useState('');
  const [offerType, setOfferType] = useState<'percentage' | 'fixed'>('percentage');
  const [offerValue, setOfferValue] = useState('10');
  const [offerMinOrder, setOfferMinOrder] = useState('20000');

  // Zone quick form
  const [zoneName, setZoneName] = useState('');
  const [zoneFee, setZoneFee] = useState('3000');
  const [zoneBranchId, setZoneBranchId] = useState('');

  // Settings form state
  const [settingsDraft, setSettingsDraft] = useState<RestaurantSettingsDTO | null>(null);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState(false);

  const loadDashboard = useCallback(async () => {
    if (user.role !== 'ADMIN') return;
    setLoadingData(true);
    setDataError(null);
    try {
      const fallback = getFallbackMenuData();
      const mockDashboard: DashboardPayload = dashboard || {
        stats: {
          todayOrdersCount: 2,
          todaySales: 18000,
          totalOrdersCount: 12,
          newOrdersCount: 1,
          preparingOrdersCount: 1,
          completedOrdersCount: 10,
          topDishes: fallback.products.slice(0, 3).map((p) => ({
            productName: p.name,
            totalQty: 4,
            totalRevenue: p.price * 4,
          })),
        },
        orders: [],
        products: fallback.products,
        categories: fallback.categories,
        addons: [
          { id: 'addon-1', name: 'جبنة إضافية', price: 1000, isAvailable: true, sortOrder: 1 },
          { id: 'addon-2', name: 'صوص ثومية إضافي', price: 500, isAvailable: true, sortOrder: 2 },
        ],
        offers: fallback.offers,
        settings: fallback.settings,
        branches: fallback.branches,
        deliveryZones: fallback.deliveryZones,
      };
      setDashboard(mockDashboard);
      setSettingsDraft(mockDashboard.settings);
    } catch (err: any) {
      setDataError(err?.message || 'تعذر تحميل البيانات');
    } finally {
      setLoadingData(false);
    }
  }, [user.role, dashboard]);

  useEffect(() => {
    if (user.role === 'ADMIN') {
      loadDashboard();
    }
  }, [user.role]);

  const refreshAll = async () => {
    await onMenuMutated();
  };

  const updateOrderStatus = async (orderId: string, status: OrderStatus) => {
    if (!dashboard) return;
    setDashboard({
      ...dashboard,
      orders: dashboard.orders.map((o) => (o.id === orderId ? { ...o, status } : o)),
    });
  };

  const toggleProductField = async (
    productId: string,
    patch: { isAvailable?: boolean; isVisible?: boolean }
  ) => {
    if (!dashboard) return;
    setDashboard({
      ...dashboard,
      products: dashboard.products.map((p) => (p.id === productId ? { ...p, ...patch } : p)),
    });
    await onMenuMutated();
  };

  const deleteProduct = async (productId: string) => {
    if (!dashboard) return;
    setDashboard({
      ...dashboard,
      products: dashboard.products.filter((p) => p.id !== productId),
    });
    await onMenuMutated();
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim() || !dashboard) return;
    const newCat: CategoryDTO = {
      id: 'cat-' + Date.now(),
      slug: newCatName.trim().toLowerCase().replace(/\s+/g, '-'),
      name: newCatName.trim(),
      sortOrder: dashboard.categories.length + 1,
      isActive: true,
    };
    setDashboard({
      ...dashboard,
      categories: [...dashboard.categories, newCat],
    });
    setNewCatName('');
    await onMenuMutated();
  };

  const handleToggleCategory = async (cat: CategoryDTO) => {
    if (!dashboard) return;
    setDashboard({
      ...dashboard,
      categories: dashboard.categories.map((c) =>
        c.id === cat.id ? { ...c, isActive: !c.isActive } : c
      ),
    });
    await onMenuMutated();
  };

  const handleAddAddon = async (e: FormEvent) => {
    e.preventDefault();
    if (!newAddonName.trim() || !dashboard) return;
    const newAddon: AddonDTO = {
      id: 'addon-' + Date.now(),
      name: newAddonName.trim(),
      price: Number(newAddonPrice) || 0,
      isAvailable: true,
      sortOrder: dashboard.addons.length + 1,
    };
    setDashboard({
      ...dashboard,
      addons: [...dashboard.addons, newAddon],
    });
    setNewAddonName('');
  };

  const handleAddOffer = async (e: FormEvent) => {
    e.preventDefault();
    if (!offerTitle.trim() || !dashboard) return;
    const newOffer: OfferDTO = {
      id: 'offer-' + Date.now(),
      title: offerTitle.trim(),
      description: '',
      discountType: offerType,
      discountValue: Number(offerValue) || 10,
      minOrderAmount: Number(offerMinOrder) || 0,
      applicableProductIds: [],
      isActive: true,
    };
    setDashboard({
      ...dashboard,
      offers: [...dashboard.offers, newOffer],
    });
    setOfferTitle('');
    await onMenuMutated();
  };

  const handleToggleOffer = async (offer: OfferDTO) => {
    if (!dashboard) return;
    setDashboard({
      ...dashboard,
      offers: dashboard.offers.map((o) =>
        o.id === offer.id ? { ...o, isActive: !o.isActive } : o
      ),
    });
    await onMenuMutated();
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!settingsDraft || !dashboard) return;
    setDashboard({
      ...dashboard,
      settings: settingsDraft,
    });
    setSettingsSavedMsg(true);
    setTimeout(() => setSettingsSavedMsg(false), 2500);
    await onMenuMutated();
  };

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'نظرة عامة', icon: LayoutDashboard },
    { id: 'orders', label: 'الطلبات', icon: ShoppingBag },
    { id: 'products', label: 'المنتجات', icon: Package },
    { id: 'categories', label: 'التصنيفات والإضافات', icon: FolderKanban },
    { id: 'branches', label: 'إدارة الفروع', icon: Store },
    { id: 'offers', label: 'العروض', icon: Tag },
    { id: 'settings', label: 'الإعدادات', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#F9FAFB]">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 border-b border-[#F1F1F1] bg-white px-4 py-3">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {(() => {
              const logo = resolveOptimizedImage('/assets/aistudio/image_96bd9560.png', 'logo');
              return (
                <img
                  src={logo.src}
                  srcSet={logo.srcSet}
                  sizes={logo.sizes}
                  alt="مطعم بيروت"
                  width={36}
                  height={36}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 rounded-xl object-cover"
                />
              );
            })()}
            <div>
              <h1 className="text-base font-extrabold text-[#111827]">لوحة إدارة مطعم بيروت</h1>
              <p className="text-[11px] text-[#6B7280]">{user.email || `@${user.username}`}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBackToMenu}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-xs font-bold text-[#111827] hover:bg-gray-100"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>المنيو</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              data-testid="admin-logout-button"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#F1F1F1] bg-white px-3 text-xs font-bold text-[#B91C1C] hover:bg-red-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">تسجيل الخروج</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-5 space-y-5">
        {/* Tabs */}
        <nav className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {navItems.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                  active
                    ? 'bg-[#C9182B] text-white shadow-sm'
                    : 'bg-white text-[#4B5563] border border-[#F1F1F1] hover:text-[#111827]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {dataError && (
          <div className="rounded-xl bg-red-50 px-4 py-3 text-xs font-bold text-[#B91C1C]">
            {dataError}
          </div>
        )}

        {loadingData && !dashboard ? (
          <div className="rounded-2xl border border-[#F1F1F1] bg-white p-10 text-center text-sm font-bold text-[#6B7280]">
            جاري تحميل بيانات الإدارة...
          </div>
        ) : (
          dashboard && (
            <>
              {/* Overview */}
              {activeTab === 'overview' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                    <div className="rounded-[16px] border border-[#F1F1F1] bg-white p-4">
                      <p className="text-xs text-[#6B7280]">طلبات اليوم</p>
                      <p className="mt-1.5 text-2xl font-extrabold text-[#111827] tabular-nums">
                        {dashboard.stats.todayOrdersCount}
                      </p>
                    </div>
                    <div className="rounded-[16px] border border-[#F1F1F1] bg-white p-4">
                      <p className="text-xs text-[#6B7280]">مبيعات اليوم</p>
                      <p className="mt-1.5 text-xl font-extrabold text-[#C9182B] tabular-nums">
                        {formatIQD(dashboard.stats.todaySales)}
                      </p>
                    </div>
                    <div className="rounded-[16px] border border-[#F1F1F1] bg-white p-4">
                      <p className="text-xs text-[#6B7280]">طلبات جديدة</p>
                      <p className="mt-1.5 text-2xl font-extrabold text-[#111827] tabular-nums">
                        {dashboard.stats.newOrdersCount}
                      </p>
                    </div>
                    <div className="rounded-[16px] border border-[#F1F1F1] bg-white p-4">
                      <p className="text-xs text-[#6B7280]">قيد التحضير</p>
                      <p className="mt-1.5 text-2xl font-extrabold text-[#111827] tabular-nums">
                        {dashboard.stats.preparingOrdersCount}
                      </p>
                    </div>
                    <div className="rounded-[16px] border border-[#F1F1F1] bg-white p-4">
                      <p className="text-xs text-[#6B7280]">مكتملة</p>
                      <p className="mt-1.5 text-2xl font-extrabold text-[#15803D] tabular-nums">
                        {dashboard.stats.completedOrdersCount}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-[16px] border border-[#F1F1F1] bg-white p-5">
                    <h2 className="text-base font-extrabold text-[#111827]">أكثر الأطباق طلباً</h2>
                    {dashboard.stats.topDishes.length === 0 ? (
                      <p className="mt-3 text-xs text-[#6B7280]">لا توجد طلبات مسجلة بعد.</p>
                    ) : (
                      <div className="mt-3 divide-y divide-[#F1F1F1]">
                        {dashboard.stats.topDishes.map((dish, i) => (
                          <div
                            key={dish.productName}
                            className="flex items-center justify-between py-2.5 text-sm"
                          >
                            <span className="font-bold text-[#111827]">
                              {i + 1}. {dish.productName}
                            </span>
                            <div className="flex items-center gap-4 text-xs tabular-nums">
                              <span className="text-[#6B7280]">{dish.totalQty} طلب</span>
                              <span className="font-bold text-[#C9182B]">
                                {formatIQD(dish.totalRevenue)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Orders */}
              {activeTab === 'orders' && (
                <div className="space-y-3">
                  {dashboard.orders.length === 0 ? (
                    <div className="rounded-[16px] border border-[#F1F1F1] bg-white p-10 text-center text-sm text-[#6B7280]">
                      لا توجد طلبات حالياً.
                    </div>
                  ) : (
                    dashboard.orders.map((order) => (
                      <div
                        key={order.id}
                        className="rounded-[16px] border border-[#F1F1F1] bg-white p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F1F1] pb-3">
                          <div>
                            <span className="text-sm font-extrabold text-[#C9182B] tabular-nums">
                              {order.orderNumber}
                            </span>
                            <span className="mx-2 text-gray-300">·</span>
                            <span className="text-sm font-bold text-[#111827]">
                              {order.customerName}
                            </span>
                            <span className="mx-2 text-gray-300">·</span>
                            <span className="text-xs text-[#6B7280] tabular-nums">
                              {order.customerPhone}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <select
                              aria-label={`تغيير حالة الطلب ${order.orderNumber}`}
                              value={order.status}
                              onChange={(e) =>
                                updateOrderStatus(order.id, e.target.value as OrderStatus)
                              }
                              className="h-9 rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-xs font-bold text-[#111827]"
                            >
                              {Object.entries(ORDER_STATUS_LABELS).map(([k, label]) => (
                                <option key={k} value={k}>
                                  {label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="text-xs text-[#4B5563] space-y-1">
                          <p>
                            <span className="font-bold text-[#111827]">الاستلام: </span>
                            {order.fulfillmentType === 'delivery'
                              ? `توصيل (${order.deliveryZoneName}) — ${order.deliveryAddress}`
                              : order.fulfillmentType === 'pickup'
                                ? `استلام من ${order.branchName} (${order.pickupTime})`
                                : `طاولة رقم ${order.tableNumber}`}
                          </p>
                          <div className="pt-1 space-y-1">
                            {order.items.map((item) => (
                              <div key={item.id} className="flex justify-between">
                                <span>
                                  {item.quantity} × {item.productName}
                                  {item.variantName ? ` (${item.variantName})` : ''}
                                  {item.addons.length > 0
                                    ? ` + ${item.addons.map((a) => a.addonName).join('، ')}`
                                    : ''}
                                </span>
                                <span className="font-bold tabular-nums">
                                  {formatIQD(item.lineTotal)}
                                </span>
                              </div>
                            ))}
                          </div>
                          <div className="flex justify-between border-t border-[#F1F1F1] pt-2 text-sm font-extrabold text-[#111827]">
                            <span>الإجمالي النهائي</span>
                            <span className="text-[#C9182B] tabular-nums">
                              {formatIQD(order.totalAmount)}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Products */}
              {activeTab === 'products' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-extrabold text-[#111827]">
                      إدارة الأطباق ({dashboard.products.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProduct(null);
                        setProductModalOpen(true);
                      }}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#C9182B] px-4 text-xs font-bold text-white hover:bg-[#A91020]"
                    >
                      <Plus className="h-4 w-4" />
                      <span>إضافة طبق</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {dashboard.products.map((prod) => (
                      <div
                        key={prod.id}
                        className="flex items-center justify-between gap-3 rounded-[16px] border border-[#F1F1F1] bg-white p-3.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-[#111827]">{prod.name}</p>
                          <p className="text-xs font-bold text-[#C9182B] tabular-nums">
                            {formatIQD(prod.price)}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                toggleProductField(prod.id, { isAvailable: !prod.isAvailable })
                              }
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                                prod.isAvailable
                                  ? 'bg-green-50 text-[#15803D]'
                                  : 'bg-red-50 text-[#B91C1C]'
                              }`}
                            >
                              {prod.isAvailable ? 'متوفر' : 'غير متوفر'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                toggleProductField(prod.id, { isVisible: !prod.isVisible })
                              }
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                                prod.isVisible
                                  ? 'bg-[#F9FAFB] text-[#374151]'
                                  : 'bg-gray-200 text-[#6B7280]'
                              }`}
                            >
                              {prod.isVisible ? 'ظاهر' : 'مخفي'}
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProduct(prod);
                              setProductModalOpen(true);
                            }}
                            aria-label={`تعديل ${prod.name}`}
                            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] text-[#374151] hover:text-[#111827]"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteProduct(prod.id)}
                            aria-label={`حذف ${prod.name}`}
                            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#F1F1F1] bg-white text-[#B91C1C] hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Categories & Addons */}
              {activeTab === 'categories' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="rounded-[16px] border border-[#F1F1F1] bg-white p-4 space-y-4">
                    <h2 className="text-base font-extrabold text-[#111827]">التصنيفات</h2>
                    <form onSubmit={handleAddCategory} className="flex gap-2">
                      <input
                        type="text"
                        placeholder="اسم التصنيف الجديد..."
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                        className="h-10 flex-1 rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-xs"
                      />
                      <button
                        type="submit"
                        className="h-10 rounded-xl bg-[#C9182B] px-4 text-xs font-bold text-white"
                      >
                        إضافة
                      </button>
                    </form>
                    <div className="divide-y divide-[#F1F1F1]">
                      {dashboard.categories.map((c) => (
                        <div key={c.id} className="flex items-center justify-between py-2.5 text-xs">
                          <span className="font-bold text-[#111827]">{c.name}</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleCategory(c)}
                              className={`rounded-lg px-2.5 py-1 font-bold ${
                                c.isActive ? 'bg-green-50 text-[#15803D]' : 'bg-gray-100 text-[#6B7280]'
                              }`}
                            >
                              {c.isActive ? 'مفعل' : 'معطل'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/api/admin/categories/${c.id}`, {
                                  method: 'DELETE',
                                });
                                await refreshAll();
                              }}
                              aria-label={`حذف ${c.name}`}
                              className="text-[#B91C1C]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-[16px] border border-[#F1F1F1] bg-white p-4 space-y-4">
                    <h2 className="text-base font-extrabold text-[#111827]">الإضافات العامة</h2>
                    <form onSubmit={handleAddAddon} className="flex gap-2">
                      <input
                        type="text"
                        placeholder="اسم الإضافة..."
                        value={newAddonName}
                        onChange={(e) => setNewAddonName(e.target.value)}
                        className="h-10 flex-1 rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-xs"
                      />
                      <input
                        type="number"
                        value={newAddonPrice}
                        onChange={(e) => setNewAddonPrice(e.target.value)}
                        className="h-10 w-24 rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-2.5 text-xs tabular-nums"
                      />
                      <button
                        type="submit"
                        className="h-10 rounded-xl bg-[#C9182B] px-4 text-xs font-bold text-white"
                      >
                        إضافة
                      </button>
                    </form>
                    <div className="divide-y divide-[#F1F1F1]">
                      {dashboard.addons.map((a) => (
                        <div key={a.id} className="flex items-center justify-between py-2.5 text-xs">
                          <span className="font-bold text-[#111827]">{a.name}</span>
                          <div className="flex items-center gap-3">
                            <span className="font-bold text-[#C9182B] tabular-nums">
                              {formatIQD(a.price)}
                            </span>
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/api/admin/addons/${a.id}`, {
                                  method: 'DELETE',
                                });
                                await refreshAll();
                              }}
                              aria-label={`حذف ${a.name}`}
                              className="text-[#B91C1C]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Offers */}
              {activeTab === 'offers' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <form
                    onSubmit={handleAddOffer}
                    className="rounded-[16px] border border-[#F1F1F1] bg-white p-4 space-y-3"
                  >
                    <h2 className="text-base font-extrabold text-[#111827]">إنشاء عرض جديد</h2>
                    <input
                      type="text"
                      required
                      placeholder="عنوان العرض (مثال: خصم 15% على الطلبات)"
                      value={offerTitle}
                      onChange={(e) => setOfferTitle(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-xs"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <select
                        value={offerType}
                        onChange={(e) => setOfferType(e.target.value as 'percentage' | 'fixed')}
                        className="h-10 rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-2 text-xs"
                      >
                        <option value="percentage">نسبة %</option>
                        <option value="fixed">مبلغ ثابت د.ع</option>
                      </select>
                      <input
                        type="number"
                        placeholder="القيمة"
                        value={offerValue}
                        onChange={(e) => setOfferValue(e.target.value)}
                        className="h-10 rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-xs tabular-nums"
                      />
                      <input
                        type="number"
                        placeholder="الحد الأدنى"
                        value={offerMinOrder}
                        onChange={(e) => setOfferMinOrder(e.target.value)}
                        className="h-10 rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-xs tabular-nums"
                      />
                    </div>
                    <button
                      type="submit"
                      className="h-10 w-full rounded-xl bg-[#C9182B] text-xs font-bold text-white hover:bg-[#A91020]"
                    >
                      حفظ العرض
                    </button>
                  </form>

                  <div className="rounded-[16px] border border-[#F1F1F1] bg-white p-4 space-y-3">
                    <h2 className="text-base font-extrabold text-[#111827]">العروض الحالية</h2>
                    <div className="divide-y divide-[#F1F1F1]">
                      {dashboard.offers.map((o) => (
                        <div key={o.id} className="flex items-center justify-between py-2.5 text-xs">
                          <div>
                            <p className="font-bold text-[#111827]">{o.title}</p>
                            <p className="text-[#6B7280] tabular-nums">
                              {o.discountType === 'percentage'
                                ? `${o.discountValue}%`
                                : formatIQD(o.discountValue)}{' '}
                              · حد أدنى {formatIQD(o.minOrderAmount)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleOffer(o)}
                              className={`rounded-lg px-2.5 py-1 font-bold ${
                                o.isActive ? 'bg-green-50 text-[#15803D]' : 'bg-gray-100 text-[#6B7280]'
                              }`}
                            >
                              {o.isActive ? 'فعال' : 'معطل'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/api/admin/offers/${o.id}`, {
                                  method: 'DELETE',
                                });
                                await refreshAll();
                              }}
                              aria-label={`حذف ${o.title}`}
                              className="text-[#B91C1C]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Branches */}
              {activeTab === 'branches' && (
                <BranchesAdminTab
                  branches={dashboard.branches}
                  onMutated={refreshAll}
                />
              )}

              {/* Settings */}
              {activeTab === 'settings' && settingsDraft && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <form
                    onSubmit={handleSaveSettings}
                    className="rounded-[16px] border border-[#F1F1F1] bg-white p-5 space-y-3.5"
                  >
                    <h2 className="text-base font-extrabold text-[#111827]">إعدادات المطعم</h2>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#374151]">
                          اسم المطعم
                        </label>
                        <input
                          type="text"
                          value={settingsDraft.nameAr}
                          onChange={(e) =>
                            setSettingsDraft({ ...settingsDraft, nameAr: e.target.value })
                          }
                          className="h-10 w-full rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#374151]">
                          رقم واتساب المطعم
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={settingsDraft.whatsappNumber}
                          onChange={(e) =>
                            setSettingsDraft({ ...settingsDraft, whatsappNumber: e.target.value })
                          }
                          className="h-10 w-full rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-right text-xs tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#374151]">
                          ساعات العمل
                        </label>
                        <input
                          type="text"
                          value={settingsDraft.openingHours}
                          onChange={(e) =>
                            setSettingsDraft({ ...settingsDraft, openingHours: e.target.value })
                          }
                          className="h-10 w-full rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#374151]">
                          رسوم التوصيل الافتراضية
                        </label>
                        <input
                          type="number"
                          value={settingsDraft.defaultDeliveryFee}
                          onChange={(e) =>
                            setSettingsDraft({
                              ...settingsDraft,
                              defaultDeliveryFee: Number(e.target.value) || 0,
                            })
                          }
                          className="h-10 w-full rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-xs tabular-nums"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-[#374151]">
                        الحد الأدنى للطلب (د.ع)
                      </label>
                      <input
                        type="number"
                        value={settingsDraft.minOrderAmount}
                        onChange={(e) =>
                          setSettingsDraft({
                            ...settingsDraft,
                            minOrderAmount: Number(e.target.value) || 0,
                          })
                        }
                        className="h-10 w-full rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-xs tabular-nums"
                      />
                    </div>

                    <div className="flex flex-wrap gap-4 pt-1 text-xs font-bold text-[#374151]">
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={settingsDraft.isOpen}
                          onChange={(e) =>
                            setSettingsDraft({ ...settingsDraft, isOpen: e.target.checked })
                          }
                          className="accent-[#C9182B]"
                        />
                        <span>المطعم مفتوح الآن</span>
                      </label>
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={settingsDraft.deliveryEnabled}
                          onChange={(e) =>
                            setSettingsDraft({ ...settingsDraft, deliveryEnabled: e.target.checked })
                          }
                          className="accent-[#C9182B]"
                        />
                        <span>تفعيل التوصيل</span>
                      </label>
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={settingsDraft.pickupEnabled}
                          onChange={(e) =>
                            setSettingsDraft({ ...settingsDraft, pickupEnabled: e.target.checked })
                          }
                          className="accent-[#C9182B]"
                        />
                        <span>تفعيل الاستلام</span>
                      </label>
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={settingsDraft.dineInEnabled}
                          onChange={(e) =>
                            setSettingsDraft({ ...settingsDraft, dineInEnabled: e.target.checked })
                          }
                          className="accent-[#C9182B]"
                        />
                        <span>تفعيل الطاولات</span>
                      </label>
                    </div>

                    {settingsSavedMsg && (
                      <p className="text-xs font-bold text-[#15803D]">تم حفظ الإعدادات بنجاح</p>
                    )}

                    <button
                      type="submit"
                      className="h-10 w-full rounded-xl bg-[#C9182B] text-xs font-bold text-white hover:bg-[#A91020]"
                    >
                      حفظ الإعدادات
                    </button>
                  </form>

                  <div className="space-y-4">
                    {/* Delivery Zones */}
                    <div className="rounded-[16px] border border-[#F1F1F1] bg-white p-4 space-y-3">
                      <h3 className="text-sm font-extrabold text-[#111827]">مناطق التوصيل حسب الفرع</h3>
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!zoneName.trim()) return;
                          const effectiveBranchId =
                            zoneBranchId || dashboard.branches[0]?.id || null;
                          await apiFetch('/api/admin/zones', {
                            method: 'POST',
                            headers: {
                              'Content-Type': 'application/json',
                            },
                            body: JSON.stringify({
                              name: zoneName.trim(),
                              fee: Number(zoneFee) || 0,
                              branchId: effectiveBranchId,
                            }),
                          });
                          setZoneName('');
                          await refreshAll();
                        }}
                        className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_90px_auto] gap-2"
                      >
                        <select
                          aria-label="الفرع التابع للمنطقة"
                          value={zoneBranchId || dashboard.branches[0]?.id || ''}
                          onChange={(e) => setZoneBranchId(e.target.value)}
                          className="h-9 rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-2 text-xs text-[#111827]"
                        >
                          {dashboard.branches.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          placeholder="اسم المنطقة..."
                          value={zoneName}
                          onChange={(e) => setZoneName(e.target.value)}
                          className="h-9 rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-xs"
                        />
                        <input
                          type="number"
                          value={zoneFee}
                          onChange={(e) => setZoneFee(e.target.value)}
                          className="h-9 rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-2 text-xs tabular-nums"
                        />
                        <button
                          type="submit"
                          className="h-9 rounded-xl bg-[#C9182B] px-3 text-xs font-bold text-white"
                        >
                          إضافة
                        </button>
                      </form>
                      <div className="divide-y divide-[#F1F1F1] text-xs">
                        {dashboard.deliveryZones.map((z) => {
                          const linkedBranch = dashboard.branches.find((b) => b.id === z.branchId);
                          return (
                            <div key={z.id} className="flex items-center justify-between py-2">
                              <div>
                                <span className="font-bold text-[#111827]">{z.name}</span>
                                {linkedBranch && (
                                  <span className="mr-2 text-[11px] font-medium text-[#6B7280]">
                                    ({linkedBranch.name})
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-3">
                                <span className="tabular-nums text-[#C9182B] font-bold">
                                  {formatIQD(z.fee)}
                                </span>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await apiFetch(`/api/admin/zones/${z.id}`, {
                                      method: 'DELETE',
                                    });
                                    await refreshAll();
                                  }}
                                  aria-label={`حذف ${z.name}`}
                                  className="text-[#B91C1C]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Quick link to Branches Tab */}
                    <div className="rounded-[16px] border border-[#F1F1F1] bg-white p-4 flex items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-extrabold text-[#111827]">
                          فروع البصرة ({dashboard.branches.length})
                        </h3>
                        <p className="mt-0.5 text-xs text-[#6B7280]">
                          عدّل أرقام الهواتف والواتساب والعناوين وحالة كل فرع من تبويب إدارة الفروع.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('branches')}
                        className="shrink-0 rounded-xl bg-[#111827] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#1F2937]"
                      >
                        إدارة الفروع
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )
        )}
      </div>

      <ProductFormModal
        open={productModalOpen}
        editingProduct={editingProduct}
        categories={dashboard?.categories ?? []}
        addons={dashboard?.addons ?? []}
        onClose={() => setProductModalOpen(false)}
        onSaved={refreshAll}
      />
    </div>
  );
}
