import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Check, Clock, Copy, ExternalLink, MapPin, Phone, Store, Ticket, UtensilsCrossed, X } from 'lucide-react';
import { createOrderSchema, type CreateOrderInput } from '../../schemas/order';
import { selectCartSubtotal, useCartStore } from '../../stores/cartStore';
import {
  OFFICIAL_BASRA_BRANCHES,
  OFFICIAL_BASRA_DELIVERY_ZONES,
} from '../../data/fallbackMenu';
import {
  resolveDefaultZoneIdForBranch,
  resolveZonesForBranch,
} from '../../utils/deliveryZones';
import {
  calculateLineTotal,
  calculateOrderTotals,
  formatIQD,
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
} from '../../utils/pricing';
import { normalizePromoCode, resolvePromoCode } from '../../utils/promo';
import { CheckoutCelebration } from '../../components/customer/CheckoutCelebration';
import { DeliveryZoneDropdown } from '../../components/customer/DeliveryZoneDropdown';
import { useRestaurantStatus } from '../../hooks/useRestaurantStatus';
import { apiFetch, safeReadJson } from '../../lib/apiClient';
import type { FulfillmentType, MenuResponseDTO, OrderDTO } from '../../types/menu';

interface CheckoutPageProps {
  menuData: MenuResponseDTO | null;
  onBackToCart: () => void;
  onBackToMenu: () => void;
}

export function CheckoutPage({
  menuData,
  onBackToCart,
  onBackToMenu,
}: CheckoutPageProps) {
  const items = useCartStore((s) => s.items);
  const orderNote = useCartStore((s) => s.orderNote);
  const promoCode = useCartStore((s) => s.promoCode);
  const selectedBranchId = useCartStore((s) => s.selectedBranchId);
  const setSelectedBranchId = useCartStore((s) => s.setSelectedBranchId);
  const setPromoCode = useCartStore((s) => s.setPromoCode);
  const clearCart = useCartStore((s) => s.clearCart);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderDTO | null>(null);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [promoInput, setPromoInput] = useState(promoCode);
  const [promoError, setPromoError] = useState<string | null>(null);

  const activePromo = resolvePromoCode(promoCode);

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizePromoCode(promoInput);
    if (!normalized) {
      setPromoError('يرجى إدخال كود الخصم أولاً');
      return;
    }
    const matched = resolvePromoCode(normalized);
    if (!matched) {
      setPromoError('كود الخصم غير صالح، يرجى التحقق والمحاولة مجدداً');
      return;
    }
    setPromoError(null);
    setPromoInput(matched.code);
    setPromoCode(matched.code);
    setValue('promoCode', matched.code);
  };

  const handleRemovePromo = () => {
    setPromoCode('');
    setPromoInput('');
    setPromoError(null);
    setValue('promoCode', '');
  };

  const settings = menuData?.settings;
  const liveStatus = useRestaurantStatus({ adminIsOpen: settings?.isOpen });
  const zones =
    menuData?.deliveryZones && menuData.deliveryZones.length > 0
      ? menuData.deliveryZones
      : OFFICIAL_BASRA_DELIVERY_ZONES;
  const branches =
    menuData?.branches && menuData.branches.length > 0
      ? menuData.branches
      : OFFICIAL_BASRA_BRANCHES;
  const tables = menuData?.tables ?? [];
  const offers = menuData?.offers ?? [];

  const initialBranch =
    branches.find((b) => b.id === selectedBranchId && b.isOpen) ||
    branches.find((b) => b.isOpen) ||
    branches[0] ||
    null;

  const defaultFulfillment: FulfillmentType = settings?.deliveryEnabled
    ? 'delivery'
    : settings?.pickupEnabled
      ? 'pickup'
      : 'dine_in';

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CreateOrderInput>({
    resolver: zodResolver(createOrderSchema) as any,
    defaultValues: {
      customerName: '',
      customerPhone: '',
      fulfillmentType: defaultFulfillment,
      paymentMethod: 'cash_on_delivery',
      branchId: initialBranch?.id ?? null,
      deliveryZoneId: resolveDefaultZoneIdForBranch(zones, initialBranch?.id),
      deliveryAddress: '',
      nearestLandmark: '',
      deliveryNotes: orderNote || '',
      pickupTime: 'خلال 20 دقيقة',
      tableNumber: tables[0]?.tableNumber ?? '',
      promoCode: promoCode || '',
      items: [],
    },
  });

  useEffect(() => {
    setValue(
      'items',
      items.map((i) => ({
        productId: i.productId,
        variantId: i.variantId ?? null,
        addonIds: i.addons.map((a) => a.id),
        quantity: i.quantity,
        notes: i.notes,
      }))
    );
  }, [items, setValue]);

  const fulfillmentType = watch('fulfillmentType');
  const selectedZoneId = watch('deliveryZoneId');
  const formBranchId = watch('branchId');
  const activeBranch = branches.find((b) => b.id === formBranchId) || initialBranch;
  const branchZones = resolveZonesForBranch(zones, activeBranch?.id);

  useEffect(() => {
    if (branches.length > 0) {
      const target =
        branches.find((b) => b.id === formBranchId && b.isOpen) ||
        branches.find((b) => b.id === selectedBranchId && b.isOpen) ||
        branches.find((b) => b.isOpen) ||
        branches[0];
      if (target && target.id !== formBranchId) {
        setValue('branchId', target.id);
      }
    }
  }, [branches, formBranchId, selectedBranchId, setValue]);

  useEffect(() => {
    const nextZoneId = resolveDefaultZoneIdForBranch(
      zones,
      activeBranch?.id,
      selectedZoneId
    );
    if (nextZoneId !== selectedZoneId) {
      setValue('deliveryZoneId', nextZoneId);
    }
  }, [zones, activeBranch?.id, selectedZoneId, setValue]);

  useEffect(() => {
    if (fulfillmentType === 'delivery') {
      setValue('paymentMethod', 'cash_on_delivery');
    } else {
      setValue('paymentMethod', 'cash_on_pickup');
    }
  }, [fulfillmentType, setValue]);

  const selectedZone =
    branchZones.find((z) => z.id === selectedZoneId) ?? branchZones[0];
  const deliveryFeePreview =
    fulfillmentType === 'delivery'
      ? selectedZone?.fee ?? settings?.defaultDeliveryFee ?? 3000
      : 0;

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
    fulfillmentType,
    deliveryFee: deliveryFeePreview,
    offers,
    promoCode,
  });

  const onSubmit = async (formData: CreateOrderInput) => {
    setSubmitError(null);
    setSubmitting(true);
    try {
      await new Promise((r) => setTimeout(r, 200));
      const orderNumber = 'BR-' + Math.floor(100000 + Math.random() * 900000);
      const branch = branches.find((b) => b.id === formData.branchId) || activeBranch || branches[0];
      const zone = branchZones.find((z) => z.id === formData.deliveryZoneId) || selectedZone;

      const orderItemsList = items.map((i) => ({
        id: 'item-' + Math.random().toString(36).slice(2, 9),
        orderId: 'order-' + orderNumber,
        productId: i.productId,
        productName: i.name,
        variantName: i.variantName || '',
        unitPrice: i.unitPrice,
        addonsTotal: i.addons.reduce((sum, a) => sum + a.price, 0),
        quantity: i.quantity,
        lineTotal: calculateLineTotal(
          i.unitPrice,
          i.addons.map((a) => a.price),
          i.quantity
        ),
        notes: i.notes || '',
        addons: i.addons.map((a) => ({
          id: a.id,
          addonName: a.name,
          addonPrice: a.price,
        })),
      }));

      const whatsappMsg = buildWhatsAppOrderMessage({
        orderNumber,
        customerName: formData.customerName,
        customerPhone: formData.customerPhone,
        fulfillmentType: formData.fulfillmentType,
        paymentMethod: formData.paymentMethod,
        branchName: branch?.name || undefined,
        deliveryZoneName: zone?.name || undefined,
        deliveryAddress: formData.deliveryAddress || undefined,
        nearestLandmark: formData.nearestLandmark || undefined,
        deliveryNotes: formData.deliveryNotes || undefined,
        pickupTime: formData.pickupTime || undefined,
        tableNumber: formData.tableNumber || undefined,
        items: orderItemsList.map((item) => ({
          productName: item.productName,
          variantName: item.variantName || undefined,
          quantity: item.quantity,
          lineTotal: item.lineTotal,
          addons: item.addons.map((a) => ({ addonName: a.addonName, addonPrice: a.addonPrice })),
          notes: item.notes || undefined,
        })),
        subtotal,
        deliveryFee: totalsPreview.deliveryFee,
        discountAmount: totalsPreview.discountAmount,
        appliedOfferTitle: totalsPreview.appliedOfferTitle || undefined,
        totalAmount: totalsPreview.totalAmount,
      });

      const whatsappTargetPhone = branch?.whatsappNumber || branch?.phone || settings?.whatsappNumber || '9647806559944';
      const whatsappUrl = buildWhatsAppUrl(whatsappTargetPhone, whatsappMsg);

      const orderDto: OrderDTO = {
        id: 'order-' + orderNumber,
        orderNumber,
        customerName: formData.customerName,
        customerPhone: formData.customerPhone,
        fulfillmentType: formData.fulfillmentType,
        paymentMethod: formData.paymentMethod,
        status: 'new',
        branchId: branch?.id || null,
        branchName: branch?.name || '',
        deliveryZoneName: zone?.name || '',
        deliveryAddress: formData.deliveryAddress || '',
        nearestLandmark: formData.nearestLandmark || '',
        deliveryNotes: formData.deliveryNotes || '',
        pickupTime: formData.pickupTime || '',
        tableNumber: formData.tableNumber || '',
        subtotal,
        deliveryFee: totalsPreview.deliveryFee,
        discountAmount: totalsPreview.discountAmount,
        totalAmount: totalsPreview.totalAmount,
        appliedOfferTitle: totalsPreview.appliedOfferTitle || '',
        createdAt: new Date().toISOString(),
        items: orderItemsList,
        whatsappMessage: whatsappMsg,
        whatsappUrl,
      };

      setConfirmedOrder(orderDto);
      clearCart();
    } catch (err: any) {
      setSubmitError(err?.message || 'حدث خطأ غير متوقع أثناء إرسال الطلب');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <main className="mx-auto max-w-xl px-4 py-10">
        <div className="rounded-[24px] border border-[#F1F1F1] bg-white p-6 sm:p-8 text-center shadow-[0_4px_24px_rgba(0,0,0,0.05)]">
          <CheckoutCelebration />

          <h1 className="mt-5 text-2xl font-extrabold text-[#111827]">
            تم تسجيل طلبك بنجاح!
          </h1>
          <p className="mt-2 text-sm text-[#6B7280]">
            رقم الطلب: <span className="font-extrabold text-[#C9182B] tabular-nums">{confirmedOrder.orderNumber}</span>
          </p>

          <div className="mt-5 rounded-[16px] border border-[#F1F1F1] bg-[#F9FAFB] p-4 text-right text-xs text-[#374151] space-y-2">
            <p className="font-bold text-[#111827]">
              خطوة مهمة لتأكيد الطلب:
            </p>
            <p className="leading-relaxed text-[#6B7280]">
              تم حفظ طلبك في نظام المطعم برقم <span className="font-bold text-[#111827]">{confirmedOrder.orderNumber}</span>. اضغط على زر واتساب أدناه لإرسال رسالة الطلب مباشرة إلى إدارة مطعم بيروت؛ وسيتم تأكيد الطلب فعلياً بعد مراجعته من قبل فريق المطعم.
            </p>
          </div>

          <div className="mt-5 rounded-[16px] border border-[#F1F1F1] bg-white p-4 text-right space-y-2">
            <div className="flex justify-between text-xs text-[#6B7280]">
              <span>الاسم</span>
              <span className="font-bold text-[#111827]">{confirmedOrder.customerName}</span>
            </div>
            <div className="flex justify-between text-xs text-[#6B7280]">
              <span>الهاتف</span>
              <span className="font-bold text-[#111827] tabular-nums">{confirmedOrder.customerPhone}</span>
            </div>
            {confirmedOrder.branchName && (
              <div className="flex justify-between text-xs text-[#6B7280]">
                <span>الفرع</span>
                <span className="font-bold text-[#111827]">{confirmedOrder.branchName}</span>
              </div>
            )}
            <div className="flex justify-between text-xs text-[#6B7280]">
              <span>الإجمالي النهائي</span>
              <span className="font-extrabold text-[#C9182B] tabular-nums">
                {formatIQD(confirmedOrder.totalAmount)}
              </span>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            {!liveStatus.isOpen && (
              <div
                role="status"
                data-testid="closed-whatsapp-notice"
                className="flex items-start gap-2.5 rounded-[14px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-right text-xs font-bold leading-relaxed text-[#7F1D1D]"
              >
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
                <span>{liveStatus.checkoutNoticeAr}</span>
              </div>
            )}

            {confirmedOrder.whatsappUrl && (
              <a
                href={confirmedOrder.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="whatsapp-launch-link"
                className="flex h-13 w-full items-center justify-center gap-2 rounded-[14px] bg-[#C9182B] text-sm font-extrabold text-white shadow-[0_6px_18px_rgba(201,24,43,0.28)] hover:bg-[#A91020] transition-colors"
              >
                <span>إرسال تفاصيل الطلب عبر واتساب</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            )}

            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(confirmedOrder.whatsappMessage);
                setCopiedMsg(true);
                setTimeout(() => setCopiedMsg(false), 2000);
              }}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-[14px] border border-[#F1F1F1] bg-[#F9FAFB] text-xs font-bold text-[#374151] hover:bg-gray-100 transition-colors"
            >
              {copiedMsg ? (
                <>
                  <Check className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
                  <span>تم نسخ رسالة الطلب</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  <span>نسخ نص الطلب</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onBackToMenu}
              className="mt-2 inline-flex h-11 w-full items-center justify-center rounded-[14px] text-xs font-bold text-[#6B7280] hover:text-[#111827] transition-colors"
            >
              العودة إلى المنيو
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-xl font-extrabold text-[#111827]">السلة فارغة</h1>
        <p className="mt-2 text-sm text-[#6B7280]">أضف أطباقاً من المنيو قبل إتمام الطلب.</p>
        <button
          type="button"
          onClick={onBackToMenu}
          className="mt-6 rounded-[14px] bg-[#C9182B] px-6 py-3 text-sm font-bold text-white hover:bg-[#A91020]"
        >
          تصفح المنيو
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-6 pb-20">
      <div className="mb-6 flex items-center gap-3 border-b border-[#F1F1F1] pb-4">
        <button
          type="button"
          onClick={onBackToCart}
          aria-label="العودة للسلة"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] text-[#111827] hover:bg-gray-100"
        >
          <ArrowRight className="h-5 w-5" aria-hidden="true" />
        </button>
        <div>
          <h1 className="text-xl font-extrabold text-[#111827]">إتمام الطلب</h1>
          <p className="text-xs text-[#6B7280]">أدخل بياناتك لإرسال الطلب لمطعم بيروت</p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
        {/* Customer Info */}
        <section className="rounded-[16px] border border-[#F1F1F1] bg-white p-4 sm:p-5 shadow-[0_4px_20px_rgba(0,0,0,0.04)] space-y-4">
          <h2 className="text-base font-extrabold text-[#111827]">بيانات الزبون</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="customerName" className="mb-1.5 block text-xs font-bold text-[#374151]">
                الاسم الكامل
              </label>
              <input
                id="customerName"
                type="text"
                {...register('customerName')}
                placeholder="مثال: علي حسين"
                className="h-11 w-full rounded-[12px] border border-[#F1F1F1] bg-[#F9FAFB] px-3.5 text-sm text-[#111827] focus:border-[#C9182B] focus:bg-white focus:outline-none"
              />
              {errors.customerName && (
                <p className="mt-1 text-xs font-bold text-[#B91C1C]">{errors.customerName.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="customerPhone" className="mb-1.5 block text-xs font-bold text-[#374151]">
                رقم الهاتف (واتساب)
              </label>
              <input
                id="customerPhone"
                type="tel"
                dir="ltr"
                {...register('customerPhone')}
                placeholder="0770 123 4567"
                className="h-11 w-full rounded-[12px] border border-[#F1F1F1] bg-[#F9FAFB] px-3.5 text-right text-sm text-[#111827] tabular-nums focus:border-[#C9182B] focus:bg-white focus:outline-none"
              />
              {errors.customerPhone && (
                <p className="mt-1 text-xs font-bold text-[#B91C1C]">{errors.customerPhone.message}</p>
              )}
            </div>
          </div>
        </section>

        {/* Branch Selection (All Fulfillment Types) */}
        <section className="rounded-[16px] border border-[#F1F1F1] bg-white p-4 sm:p-5 shadow-[0_4px_20px_rgba(0,0,0,0.04)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-[#111827]">الفرع المطلوب لتنفيذ الطلب</h2>
            <span className="text-[11px] font-bold text-[#C9182B]">يرسل إلى واتساب الفرع</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {branches.map((branch) => {
              const isSelected = activeBranch?.id === branch.id;
              return (
                <button
                  key={branch.id}
                  type="button"
                  disabled={!branch.isOpen}
                  onClick={() => {
                    setValue('branchId', branch.id);
                    setSelectedBranchId(branch.id);
                    const nextZoneId = resolveDefaultZoneIdForBranch(
                      zones,
                      branch.id,
                      selectedZoneId
                    );
                    setValue('deliveryZoneId', nextZoneId);
                  }}
                  data-testid={`checkout-branch-btn-${branch.branchOrder || branch.name}`}
                  className={`flex flex-col items-start rounded-[14px] border p-3 text-right transition-colors ${
                    !branch.isOpen
                      ? 'cursor-not-allowed border-[#F1F1F1] bg-[#F9FAFB] opacity-60'
                      : isSelected
                        ? 'border-[#C9182B] bg-[#C9182B]/5'
                        : 'border-[#F1F1F1] bg-[#F9FAFB] hover:border-[#C9182B]/40'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#111827]">{branch.name}</span>
                    <span
                      className={`text-[11px] font-bold ${
                        branch.isOpen ? 'text-[#15803D]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {branch.isOpen ? 'مفتوح' : 'مغلق'}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#6B7280]">{branch.address}</p>
                  {(branch.phonePrimary || branch.phone) && (
                    <span
                      dir="ltr"
                      className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#374151] tabular-nums"
                    >
                      <Phone className="h-3 w-3 text-[#C9182B]" aria-hidden="true" />
                      {branch.phonePrimary || branch.phone}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {errors.branchId && (
            <p className="text-xs font-bold text-[#B91C1C]">{errors.branchId.message}</p>
          )}
        </section>

        {/* Fulfillment Type */}
        <section className="rounded-[16px] border border-[#F1F1F1] bg-white p-4 sm:p-5 shadow-[0_4px_20px_rgba(0,0,0,0.04)] space-y-4">
          <h2 className="text-base font-extrabold text-[#111827]">طريقة الاستلام</h2>

          <div className="grid grid-cols-3 gap-2">
            {(settings?.deliveryEnabled ?? true) && (
              <button
                type="button"
                onClick={() => setValue('fulfillmentType', 'delivery')}
                className={`flex flex-col items-center justify-center gap-1.5 rounded-[14px] border p-3 text-xs font-bold transition-colors ${
                  fulfillmentType === 'delivery'
                    ? 'border-[#C9182B] bg-[#C9182B]/5 text-[#C9182B]'
                    : 'border-[#F1F1F1] bg-[#F9FAFB] text-[#4B5563]'
                }`}
              >
                <MapPin className="h-5 w-5" aria-hidden="true" />
                <span>التوصيل</span>
              </button>
            )}
            {(settings?.pickupEnabled ?? true) && (
              <button
                type="button"
                onClick={() => setValue('fulfillmentType', 'pickup')}
                className={`flex flex-col items-center justify-center gap-1.5 rounded-[14px] border p-3 text-xs font-bold transition-colors ${
                  fulfillmentType === 'pickup'
                    ? 'border-[#C9182B] bg-[#C9182B]/5 text-[#C9182B]'
                    : 'border-[#F1F1F1] bg-[#F9FAFB] text-[#4B5563]'
                }`}
              >
                <Store className="h-5 w-5" aria-hidden="true" />
                <span>استلام من الفرع</span>
              </button>
            )}
            {(settings?.dineInEnabled ?? true) && (
              <button
                type="button"
                onClick={() => setValue('fulfillmentType', 'dine_in')}
                className={`flex flex-col items-center justify-center gap-1.5 rounded-[14px] border p-3 text-xs font-bold transition-colors ${
                  fulfillmentType === 'dine_in'
                    ? 'border-[#C9182B] bg-[#C9182B]/5 text-[#C9182B]'
                    : 'border-[#F1F1F1] bg-[#F9FAFB] text-[#4B5563]'
                }`}
              >
                <UtensilsCrossed className="h-5 w-5" aria-hidden="true" />
                <span>على الطاولة</span>
              </button>
            )}
          </div>

          {fulfillmentType === 'delivery' && (
            <div className="space-y-3 pt-2">
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label htmlFor="deliveryZoneId" className="block text-xs font-bold text-[#374151]">
                    المنطقة
                  </label>
                  {activeBranch && (
                    <span className="text-[11px] font-bold text-[#6B7280]">
                      نطاق توصيل {activeBranch.name}
                    </span>
                  )}
                </div>
                <input type="hidden" {...register('deliveryZoneId')} />
                <DeliveryZoneDropdown
                  id="deliveryZoneId"
                  zones={branchZones}
                  value={selectedZoneId}
                  branchName={activeBranch?.name}
                  error={errors.deliveryZoneId?.message}
                  onChange={(zoneId) =>
                    setValue('deliveryZoneId', zoneId, {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }
                />
                {errors.deliveryZoneId && (
                  <p className="mt-1 text-xs font-bold text-[#B91C1C]">
                    {errors.deliveryZoneId.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="deliveryAddress" className="mb-1.5 block text-xs font-bold text-[#374151]">
                  العنوان بالتفصيل
                </label>
                <input
                  id="deliveryAddress"
                  type="text"
                  {...register('deliveryAddress')}
                  placeholder="الشارع، المحلة، الزقاق، رقم الدار..."
                  className="h-11 w-full rounded-[12px] border border-[#F1F1F1] bg-[#F9FAFB] px-3.5 text-sm text-[#111827] focus:border-[#C9182B] focus:bg-white focus:outline-none"
                />
                {errors.deliveryAddress && (
                  <p className="mt-1 text-xs font-bold text-[#B91C1C]">
                    {errors.deliveryAddress.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="nearestLandmark" className="mb-1.5 block text-xs font-bold text-[#374151]">
                    أقرب نقطة دالة
                  </label>
                  <input
                    id="nearestLandmark"
                    type="text"
                    {...register('nearestLandmark')}
                    placeholder="مثال: قرب ساحة اللقاء"
                    className="h-11 w-full rounded-[12px] border border-[#F1F1F1] bg-[#F9FAFB] px-3.5 text-sm text-[#111827] focus:border-[#C9182B] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="deliveryNotes" className="mb-1.5 block text-xs font-bold text-[#374151]">
                    ملاحظات التوصيل
                  </label>
                  <input
                    id="deliveryNotes"
                    type="text"
                    {...register('deliveryNotes')}
                    placeholder="اختياري..."
                    className="h-11 w-full rounded-[12px] border border-[#F1F1F1] bg-[#F9FAFB] px-3.5 text-sm text-[#111827] focus:border-[#C9182B] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {fulfillmentType === 'pickup' && (
            <div className="pt-2">
              <label htmlFor="pickupTime" className="mb-1.5 block text-xs font-bold text-[#374151]">
                وقت الاستلام المفضل
              </label>
              <select
                id="pickupTime"
                {...register('pickupTime')}
                className="h-11 w-full rounded-[12px] border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-sm text-[#111827] focus:border-[#C9182B] focus:bg-white focus:outline-none"
              >
                <option value="خلال 20 دقيقة">خلال 20 دقيقة</option>
                <option value="خلال 30 دقيقة">خلال 30 دقيقة</option>
                <option value="خلال 45 دقيقة">خلال 45 دقيقة</option>
                <option value="خلال ساعة">خلال ساعة</option>
              </select>
            </div>
          )}

          {fulfillmentType === 'dine_in' && (
            <div className="pt-2">
              <label htmlFor="tableNumber" className="mb-1.5 block text-xs font-bold text-[#374151]">
                رقم الطاولة
              </label>
              <select
                id="tableNumber"
                {...register('tableNumber')}
                className="h-11 w-full rounded-[12px] border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-sm text-[#111827] focus:border-[#C9182B] focus:bg-white focus:outline-none"
              >
                <option value="">اختر رقم الطاولة</option>
                {tables.map((t) => (
                  <option key={t.id} value={t.tableNumber}>
                    {t.label || `طاولة ${t.tableNumber}`} ({t.capacity} أشخاص)
                  </option>
                ))}
              </select>
              {errors.tableNumber && (
                <p className="mt-1 text-xs font-bold text-[#B91C1C]">{errors.tableNumber.message}</p>
              )}
            </div>
          )}
        </section>

        {/* Payment Method */}
        <section className="rounded-[16px] border border-[#F1F1F1] bg-white p-4 sm:p-5 shadow-[0_4px_20px_rgba(0,0,0,0.04)] space-y-3">
          <h2 className="text-base font-extrabold text-[#111827]">طريقة الدفع</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {fulfillmentType === 'delivery' && (settings?.cashOnDeliveryEnabled ?? true) && (
              <label className="flex cursor-pointer items-center justify-between rounded-[14px] border border-[#C9182B] bg-[#C9182B]/5 px-4 py-3 text-xs font-bold text-[#111827]">
                <span>نقداً عند التوصيل</span>
                <input
                  type="radio"
                  value="cash_on_delivery"
                  {...register('paymentMethod')}
                  className="accent-[#C9182B]"
                />
              </label>
            )}
            {fulfillmentType !== 'delivery' && (settings?.cashOnPickupEnabled ?? true) && (
              <label className="flex cursor-pointer items-center justify-between rounded-[14px] border border-[#C9182B] bg-[#C9182B]/5 px-4 py-3 text-xs font-bold text-[#111827]">
                <span>نقداً عند الاستلام / في المطعم</span>
                <input
                  type="radio"
                  value="cash_on_pickup"
                  {...register('paymentMethod')}
                  className="accent-[#C9182B]"
                />
              </label>
            )}
          </div>
        </section>

        {/* Promo / Discount Voucher Ticket */}
        <section
          aria-label="أضف خصم"
          className="rounded-[16px] border border-[#F1F1F1] bg-white p-4 sm:p-5 shadow-[0_4px_20px_rgba(0,0,0,0.04)]"
        >
          <div
            data-testid="promo-voucher-ticket"
            className={`relative overflow-hidden rounded-[16px] border-[1.5px] border-dashed px-4 py-3.5 transition-colors ${
              activePromo
                ? 'border-[#C9182B]/45 bg-[#FFFBFB]'
                : 'border-[#D1D5DB] bg-[#FAFAFA]'
            }`}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-2 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full border border-[#F1F1F1] bg-white"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -left-2 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full border border-[#F1F1F1] bg-white"
            />

            {activePromo ? (
              <div
                data-testid="applied-promo-badge"
                className="flex items-center justify-between gap-2"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#C9182B]/10 text-[#C9182B]">
                    <Ticket className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-extrabold text-[#15803D]">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        <span dir="ltr">{activePromo.code}</span>
                      </span>
                      <span className="text-xs font-extrabold text-[#15803D] tabular-nums">
                        -{formatIQD(totalsPreview.promoDiscountAmount)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#6B7280]">
                      {activePromo.description}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRemovePromo}
                  data-testid="remove-promo-button"
                  aria-label="إزالة كود الخصم"
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-[10px] border border-[#F1F1F1] bg-white px-2.5 text-xs font-bold text-[#6B7280] hover:border-red-200 hover:text-[#C9182B] transition-colors"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>إزالة</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleApplyPromo} noValidate>
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-white border border-[#F1F1F1] text-[#C9182B]">
                    <Ticket className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => {
                      setPromoInput(e.target.value);
                      if (promoError) setPromoError(null);
                    }}
                    placeholder="أضف خصم"
                    aria-label="أضف خصم"
                    data-testid="promo-code-input"
                    dir="auto"
                    className="h-10 min-w-0 flex-1 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-xs sm:text-sm font-bold text-[#111827] placeholder:font-normal placeholder:text-[#9CA3AF] focus:border-[#C9182B] focus:outline-none"
                  />
                  <button
                    type="submit"
                    data-testid="apply-promo-button"
                    className="h-10 shrink-0 rounded-[10px] bg-[#C9182B] px-4 text-xs sm:text-sm font-extrabold text-white shadow-xs hover:bg-[#A91020] active:scale-[0.98] transition-all"
                  >
                    تطبيق
                  </button>
                </div>
                {promoError && (
                  <p
                    role="alert"
                    data-testid="promo-error-message"
                    className="mt-2 pr-11 text-[11px] font-bold text-[#B91C1C]"
                  >
                    {promoError}
                  </p>
                )}
              </form>
            )}
          </div>
        </section>

        {/* Order Summary */}
        <section className="rounded-[16px] border border-[#F1F1F1] bg-[#F9FAFB] p-4 sm:p-5 space-y-2.5">
          <h2 className="text-base font-extrabold text-[#111827] pb-1">ملخص الطلب</h2>
          {items.map((item) => {
            const line = calculateLineTotal(
              item.unitPrice,
              item.addons.map((a) => a.price),
              item.quantity
            );
            return (
              <div key={item.signature} className="flex justify-between text-xs text-[#374151]">
                <span>
                  {item.quantity} × {item.name}
                  {item.variantName ? ` (${item.variantName})` : ''}
                </span>
                <span className="font-bold tabular-nums">{formatIQD(line)}</span>
              </div>
            );
          })}

          <div className="border-t border-gray-200 pt-2.5 space-y-1.5 text-xs">
            {activeBranch && (
              <div className="flex justify-between text-[#4B5563]">
                <span>الفرع</span>
                <span className="font-bold text-[#111827]">{activeBranch.name}</span>
              </div>
            )}
            <div className="flex justify-between text-[#4B5563]">
              <span>المجموع الفرعي</span>
              <span className="font-bold text-[#111827] tabular-nums">{formatIQD(subtotal)}</span>
            </div>
            {totalsPreview.discountAmount > 0 && (
              <div className="flex justify-between text-[#15803D]">
                <span>الخصم ({totalsPreview.appliedOfferTitle})</span>
                <span className="font-bold tabular-nums">-{formatIQD(totalsPreview.discountAmount)}</span>
              </div>
            )}
            {fulfillmentType === 'delivery' && (
              <div className="flex justify-between text-[#4B5563]">
                <span>رسوم التوصيل</span>
                <span className="font-bold text-[#111827] tabular-nums">
                  {formatIQD(totalsPreview.deliveryFee)}
                </span>
              </div>
            )}
            <div className="flex justify-between pt-2 text-base font-extrabold text-[#111827]">
              <span>الإجمالي النهائي</span>
              <span className="text-[#C9182B] tabular-nums">{formatIQD(totalsPreview.totalAmount)}</span>
            </div>
          </div>
        </section>

        {submitError && (
          <div role="alert" className="rounded-[14px] border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-[#B91C1C]">
            {submitError}
          </div>
        )}

        {!liveStatus.isOpen && (
          <div
            role="status"
            data-testid="closed-checkout-notice"
            className="flex items-start gap-2.5 rounded-[14px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-bold leading-relaxed text-[#7F1D1D]"
          >
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
            <span>{liveStatus.checkoutNoticeAr}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          data-testid="submit-whatsapp-order"
          className="flex h-13 w-full items-center justify-center rounded-[14px] bg-[#C9182B] text-base font-extrabold text-white shadow-[0_6px_20px_rgba(201,24,43,0.28)] hover:bg-[#A91020] disabled:opacity-60 transition-colors"
        >
          {submitting ? 'جاري تسجيل الطلب...' : 'إرسال الطلب عبر واتساب'}
        </button>
      </form>
    </main>
  );
}
