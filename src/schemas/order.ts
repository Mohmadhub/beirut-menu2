import { z } from 'zod';

export const orderItemInputSchema = z.object({
  productId: z.string().uuid('معرف الطبق غير صالح'),
  variantId: z.string().uuid().optional().nullable(),
  addonIds: z.array(z.string().uuid()).default([]),
  quantity: z.number().int().min(1, 'الكمية يجب أن تكون 1 على الأقل').max(50),
  notes: z.string().max(300, 'الملاحظات طويلة جداً').optional().default(''),
});

export const createOrderSchema = z
  .object({
    customerName: z.string().trim().min(2, 'يرجى إدخال الاسم الكامل').max(100),
    customerPhone: z
      .string()
      .trim()
      .min(8, 'يرجى إدخال رقم هاتف صحيح')
      .max(20, 'رقم الهاتف غير صالح'),
    fulfillmentType: z.enum(['delivery', 'pickup', 'dine_in']),
    paymentMethod: z.enum(['cash_on_delivery', 'cash_on_pickup']),
    branchId: z.string().uuid().optional().nullable(),
    deliveryZoneId: z.string().uuid().optional().nullable(),
    deliveryAddress: z.string().trim().max(300).optional().default(''),
    nearestLandmark: z.string().trim().max(200).optional().default(''),
    deliveryNotes: z.string().trim().max(300).optional().default(''),
    pickupTime: z.string().trim().max(60).optional().default(''),
    tableNumber: z.string().trim().max(30).optional().default(''),
    promoCode: z.string().trim().max(40).optional().default(''),
    items: z.array(orderItemInputSchema).min(1, 'السلة فارغة، أضف طبقاً واحداً على الأقل'),
  })
  .superRefine((data, ctx) => {
    if (data.fulfillmentType === 'delivery') {
      if (!data.deliveryAddress || data.deliveryAddress.trim().length < 4) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'يرجى إدخال عنوان التوصيل بالتفصيل',
          path: ['deliveryAddress'],
        });
      }
    }
    if (data.fulfillmentType === 'pickup' && !data.branchId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'يرجى اختيار الفرع للاستلام',
        path: ['branchId'],
      });
    }
    if (data.fulfillmentType === 'dine_in' && (!data.tableNumber || !data.tableNumber.trim())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'يرجى إدخال أو اختيار رقم الطاولة',
        path: ['tableNumber'],
      });
    }
  });

export const orderStatusSchema = z.object({
  status: z.enum([
    'new',
    'reviewed',
    'preparing',
    'ready',
    'out_for_delivery',
    'completed',
    'cancelled',
  ]),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2, 'اسم التصنيف مطلوب').max(80),
  slug: z.string().trim().min(2).max(80).optional(),
  sortOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const productVariantInputSchema = z.object({
  id: z.string().uuid().optional(),
  groupName: z.string().trim().min(1).max(60).default('الحجم'),
  name: z.string().trim().min(1).max(80),
  priceDelta: z.number().int().default(0),
  priceOverride: z.number().int().nullable().optional(),
  isDefault: z.boolean().default(false),
  isRequired: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});

export const productSchema = z.object({
  categoryId: z.string().uuid('يرجى اختيار التصنيف'),
  name: z.string().trim().min(2, 'اسم الطبق مطلوب').max(120),
  slug: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(400).default(''),
  ingredients: z.string().trim().max(400).default(''),
  price: z.number().int().min(0, 'السعر يجب أن يكون موجباً'),
  imageUrl: z.string().trim().max(500).default(''),
  visualKey: z.string().trim().max(80).default(''),
  isAvailable: z.boolean().default(true),
  isVisible: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  requiresCustomization: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
  variants: z.array(productVariantInputSchema).default([]),
  addonIds: z.array(z.string().uuid()).default([]),
});

export const offerSchema = z.object({
  title: z.string().trim().min(2, 'عنوان العرض مطلوب').max(120),
  description: z.string().trim().max(300).default(''),
  discountType: z.enum(['percentage', 'fixed']),
  discountValue: z.number().int().min(1, 'قيمة الخصم مطلوبة'),
  minOrderAmount: z.number().int().min(0).default(0),
  applicableProductIds: z.array(z.string().uuid()).default([]),
  isActive: z.boolean().default(true),
});

export const settingsSchema = z.object({
  nameAr: z.string().trim().min(2).max(100),
  nameEn: z.string().trim().min(2).max(100),
  logoUrl: z.string().trim().max(500),
  whatsappNumber: z.string().trim().min(8).max(20),
  isOpen: z.boolean(),
  openingHours: z.string().trim().min(2).max(120),
  defaultDeliveryFee: z.number().int().min(0),
  minOrderAmount: z.number().int().min(0),
  deliveryEnabled: z.boolean(),
  pickupEnabled: z.boolean(),
  dineInEnabled: z.boolean(),
  cashOnDeliveryEnabled: z.boolean(),
  cashOnPickupEnabled: z.boolean(),
});

export const branchSchema = z.object({
  branchOrder: z.coerce.number().int().min(1).max(99).default(1),
  name: z.string().trim().min(2, 'اسم الفرع مطلوب').max(120),
  address: z.string().trim().min(3, 'عنوان الفرع مطلوب').max(240),
  phonePrimary: z.string().trim().min(7, 'رقم الهاتف الرئيسي مطلوب').max(25),
  phoneSecondary: z.string().trim().max(25).optional().default(''),
  whatsappNumber: z.string().trim().max(25).optional().default(''),
  openingHours: z
    .string()
    .trim()
    .min(2, 'أوقات العمل مطلوبة')
    .max(120)
    .optional()
    .default('10:00 ص – 1:00 ص'),
  isOpen: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type BranchInput = z.infer<typeof branchSchema>;
