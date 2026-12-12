import { Router } from 'express';
import { asc, desc, eq, gte, sql } from 'drizzle-orm';
import crypto from 'node:crypto';
import { db } from '../db/index.ts';
import {
  addons,
  branches,
  categories,
  deliveryZones,
  mediaAssets,
  offers,
  orderItems,
  orders,
  productAddons,
  productVariants,
  products,
  restaurantSettings,
  restaurantTables,
} from '../db/schema.ts';
import { getAdminAllOrders } from '../db/queries.ts';
import { requireAdmin, verifyCsrfHeaderOrOrigin } from '../middleware/auth.ts';
import {
  branchSchema,
  categorySchema,
  offerSchema,
  orderStatusSchema,
  productSchema,
  settingsSchema,
} from '../schemas/order.ts';
import { normalizeWhatsAppPhone } from '../utils/pricing.ts';

export const adminRouter = Router();

adminRouter.use(verifyCsrfHeaderOrOrigin);
adminRouter.use(requireAdmin);

adminRouter.get('/dashboard', async (_req, res) => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [
      allOrders,
      todayOrders,
      topDishesRows,
      allProducts,
      allCategories,
      allVariants,
      allAddons,
      allProductAddons,
      allOffers,
      settingsRows,
      allBranches,
      allZones,
      allTables,
    ] = await Promise.all([
      getAdminAllOrders(),
      db.select().from(orders).where(gte(orders.createdAt, startOfToday)),
      db
        .select({
          productName: orderItems.productName,
          totalQty: sql<number>`SUM(${orderItems.quantity})::int`,
          totalRevenue: sql<number>`SUM(${orderItems.lineTotal})::int`,
        })
        .from(orderItems)
        .groupBy(orderItems.productName)
        .orderBy(desc(sql`SUM(${orderItems.quantity})`))
        .limit(6),
      db.select().from(products).orderBy(asc(products.sortOrder), asc(products.name)),
      db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.name)),
      db.select().from(productVariants).orderBy(asc(productVariants.sortOrder)),
      db.select().from(addons).orderBy(asc(addons.sortOrder)),
      db.select().from(productAddons),
      db.select().from(offers).orderBy(desc(offers.createdAt)),
      db.select().from(restaurantSettings).limit(1),
      db.select().from(branches).orderBy(asc(branches.branchOrder), asc(branches.sortOrder)),
      db
        .select()
        .from(deliveryZones)
        .orderBy(asc(deliveryZones.sortOrder), asc(deliveryZones.name)),
      db.select().from(restaurantTables).orderBy(asc(restaurantTables.tableNumber)),
    ]);

    const todaySales = todayOrders
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + o.totalAmount, 0);

    const statusCounts = allOrders.reduce<Record<string, number>>((acc, o) => {
      acc[o.status] = (acc[o.status] || 0) + 1;
      return acc;
    }, {});

    const variantsByProduct = new Map<string, typeof allVariants>();
    for (const v of allVariants) {
      const list = variantsByProduct.get(v.productId) || [];
      list.push(v);
      variantsByProduct.set(v.productId, list);
    }

    const addonMap = new Map(allAddons.map((a) => [a.id, a]));
    const addonsByProduct = new Map<string, any[]>();
    for (const pa of allProductAddons) {
      const addon = addonMap.get(pa.addonId);
      if (!addon) continue;
      const list = addonsByProduct.get(pa.productId) || [];
      list.push({ ...pa, addon });
      addonsByProduct.set(pa.productId, list);
    }

    res.json({
      stats: {
        todayOrdersCount: todayOrders.length,
        todaySales,
        totalOrdersCount: allOrders.length,
        newOrdersCount: statusCounts['new'] || 0,
        preparingOrdersCount: statusCounts['preparing'] || 0,
        completedOrdersCount: statusCounts['completed'] || 0,
        topDishes: topDishesRows,
      },
      orders: allOrders,
      products: allProducts.map((p) => ({
        ...p,
        variants: variantsByProduct.get(p.id) || [],
        addons: addonsByProduct.get(p.id) || [],
      })),
      categories: allCategories,
      addons: allAddons,
      offers: allOffers.map((o) => {
        let ids: string[] = [];
        try {
          const parsed = JSON.parse(o.applicableProductIds);
          if (Array.isArray(parsed)) ids = parsed;
        } catch {
          ids = [];
        }
        return { ...o, applicableProductIds: ids };
      }),
      settings: settingsRows[0],
      branches: allBranches,
      deliveryZones: allZones,
      tables: allTables,
    });
  } catch (error: any) {
    console.error('Admin dashboard load error:', error);
    res.status(500).json({ error: 'تعذر تحميل لوحة الإدارة' });
  }
});

// Upload image safely (persisted in PostgreSQL for Vercel serverless compatibility)
adminRouter.post('/upload', async (req, res) => {
  try {
    const { dataUrl } = req.body as { dataUrl?: string };
    if (!dataUrl || typeof dataUrl !== 'string') {
      return res.status(400).json({ error: 'لم يتم إرفاق صورة' });
    }
    const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      return res.status(400).json({ error: 'صيغة الصورة غير مدعومة (PNG/JPG/WEBP فقط)' });
    }

    const mimeSubtype = match[1] === 'jpg' ? 'jpeg' : match[1];
    const mimeType = `image/${mimeSubtype}`;
    const base64Data = match[2];
    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.byteLength > 3 * 1024 * 1024) {
      return res.status(400).json({ error: 'حجم الصورة يتجاوز 3 ميجابايت' });
    }

    const [created] = await db
      .insert(mediaAssets)
      .values({
        mimeType,
        dataBase64: base64Data,
      })
      .returning({ id: mediaAssets.id });

    res.json({ imageUrl: `/api/uploads/${created.id}` });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'تعذر رفع الصورة' });
  }
});

// Order status update
adminRouter.patch('/orders/:id/status', async (req, res) => {
  const parsed = orderStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'حالة الطلب غير صالحة' });
  }
  try {
    const [updated] = await db
      .update(orders)
      .set({ status: parsed.data.status, updatedAt: new Date() })
      .where(eq(orders.id, req.params.id))
      .returning();
    if (!updated) {
      return res.status(404).json({ error: 'الطلب غير موجود' });
    }
    res.json({ order: updated });
  } catch (error) {
    console.error('Update order status failed:', error);
    res.status(500).json({ error: 'تعذر تحديث حالة الطلب' });
  }
});

// Categories CRUD
adminRouter.post('/categories', async (req, res) => {
  const parsed = categorySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات غير صالحة' });
  }
  try {
    const slug =
      parsed.data.slug ||
      `cat-${Date.now()}-${crypto.randomInt(100, 999)}`;
    const [created] = await db
      .insert(categories)
      .values({
        name: parsed.data.name,
        slug,
        sortOrder: parsed.data.sortOrder,
        isActive: parsed.data.isActive,
      })
      .returning();
    res.status(201).json({ category: created });
  } catch (error) {
    console.error('Create category failed:', error);
    res.status(500).json({ error: 'تعذر إضافة التصنيف' });
  }
});

adminRouter.put('/categories/:id', async (req, res) => {
  const parsed = categorySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات غير صالحة' });
  }
  try {
    const [updated] = await db
      .update(categories)
      .set({
        name: parsed.data.name,
        sortOrder: parsed.data.sortOrder,
        isActive: parsed.data.isActive,
        updatedAt: new Date(),
      })
      .where(eq(categories.id, req.params.id))
      .returning();
    if (!updated) return res.status(404).json({ error: 'التصنيف غير موجود' });
    res.json({ category: updated });
  } catch (error) {
    console.error('Update category failed:', error);
    res.status(500).json({ error: 'تعذر تعديل التصنيف' });
  }
});

adminRouter.delete('/categories/:id', async (req, res) => {
  try {
    await db.delete(categories).where(eq(categories.id, req.params.id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete category failed:', error);
    res.status(500).json({ error: 'تعذر حذف التصنيف' });
  }
});

// Products CRUD
adminRouter.post('/products', async (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات الطبق غير صالحة' });
  }
  const data = parsed.data;
  try {
    const slug = data.slug || `dish-${Date.now()}-${crypto.randomInt(100, 999)}`;
    const created = await db.transaction(async (tx) => {
      const [prod] = await tx
        .insert(products)
        .values({
          categoryId: data.categoryId,
          slug,
          name: data.name,
          description: data.description,
          ingredients: data.ingredients,
          price: data.price,
          imageUrl: data.imageUrl,
          visualKey: data.visualKey,
          isAvailable: data.isAvailable,
          isVisible: data.isVisible,
          isFeatured: data.isFeatured,
          requiresCustomization: data.requiresCustomization,
          sortOrder: data.sortOrder,
        })
        .returning();

      if (data.variants.length > 0) {
        await tx.insert(productVariants).values(
          data.variants.map((v, i) => ({
            productId: prod.id,
            groupName: v.groupName,
            name: v.name,
            priceDelta: v.priceDelta,
            priceOverride: v.priceOverride ?? null,
            isDefault: v.isDefault,
            isRequired: v.isRequired,
            sortOrder: v.sortOrder || i + 1,
          }))
        );
      }

      if (data.addonIds.length > 0) {
        await tx.insert(productAddons).values(
          data.addonIds.map((addonId) => ({
            productId: prod.id,
            addonId,
            isRequired: false,
            maxSelect: 5,
          }))
        );
      }

      return prod;
    });
    res.status(201).json({ product: created });
  } catch (error) {
    console.error('Create product failed:', error);
    res.status(500).json({ error: 'تعذر إضافة الطبق' });
  }
});

adminRouter.put('/products/:id', async (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات الطبق غير صالحة' });
  }
  const data = parsed.data;
  try {
    const updated = await db.transaction(async (tx) => {
      const [prod] = await tx
        .update(products)
        .set({
          categoryId: data.categoryId,
          name: data.name,
          description: data.description,
          ingredients: data.ingredients,
          price: data.price,
          imageUrl: data.imageUrl,
          visualKey: data.visualKey,
          isAvailable: data.isAvailable,
          isVisible: data.isVisible,
          isFeatured: data.isFeatured,
          requiresCustomization: data.requiresCustomization,
          sortOrder: data.sortOrder,
          updatedAt: new Date(),
        })
        .where(eq(products.id, req.params.id))
        .returning();

      if (!prod) return null;

      await tx.delete(productVariants).where(eq(productVariants.productId, prod.id));
      if (data.variants.length > 0) {
        await tx.insert(productVariants).values(
          data.variants.map((v, i) => ({
            productId: prod.id,
            groupName: v.groupName,
            name: v.name,
            priceDelta: v.priceDelta,
            priceOverride: v.priceOverride ?? null,
            isDefault: v.isDefault,
            isRequired: v.isRequired,
            sortOrder: v.sortOrder || i + 1,
          }))
        );
      }

      await tx.delete(productAddons).where(eq(productAddons.productId, prod.id));
      if (data.addonIds.length > 0) {
        await tx.insert(productAddons).values(
          data.addonIds.map((addonId) => ({
            productId: prod.id,
            addonId,
            isRequired: false,
            maxSelect: 5,
          }))
        );
      }

      return prod;
    });
    if (!updated) return res.status(404).json({ error: 'الطبق غير موجود' });
    res.json({ product: updated });
  } catch (error) {
    console.error('Update product failed:', error);
    res.status(500).json({ error: 'تعذر تعديل الطبق' });
  }
});

adminRouter.patch('/products/:id/toggle', async (req, res) => {
  try {
    const { isAvailable, isVisible } = req.body as {
      isAvailable?: boolean;
      isVisible?: boolean;
    };
    const [existing] = await db
      .select()
      .from(products)
      .where(eq(products.id, req.params.id))
      .limit(1);
    if (!existing) return res.status(404).json({ error: 'الطبق غير موجود' });

    const [updated] = await db
      .update(products)
      .set({
        isAvailable: typeof isAvailable === 'boolean' ? isAvailable : existing.isAvailable,
        isVisible: typeof isVisible === 'boolean' ? isVisible : existing.isVisible,
        updatedAt: new Date(),
      })
      .where(eq(products.id, req.params.id))
      .returning();
    res.json({ product: updated });
  } catch (error) {
    console.error('Toggle product failed:', error);
    res.status(500).json({ error: 'تعذر تحديث حالة الطبق' });
  }
});

adminRouter.delete('/products/:id', async (req, res) => {
  try {
    await db.delete(products).where(eq(products.id, req.params.id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete product failed:', error);
    res.status(500).json({ error: 'تعذر حذف الطبق' });
  }
});

// Addons CRUD
adminRouter.post('/addons', async (req, res) => {
  try {
    const { name, price } = req.body as { name?: string; price?: number };
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({ error: 'اسم الإضافة مطلوب' });
    }
    const [created] = await db
      .insert(addons)
      .values({
        name: name.trim(),
        price: Math.max(0, Math.round(Number(price) || 0)),
        isAvailable: true,
      })
      .returning();
    res.status(201).json({ addon: created });
  } catch (error) {
    console.error('Create addon failed:', error);
    res.status(500).json({ error: 'تعذر إضافة الإضافة' });
  }
});

adminRouter.delete('/addons/:id', async (req, res) => {
  try {
    await db.delete(addons).where(eq(addons.id, req.params.id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete addon failed:', error);
    res.status(500).json({ error: 'تعذر حذف الإضافة' });
  }
});

// Offers CRUD
adminRouter.post('/offers', async (req, res) => {
  const parsed = offerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات العرض غير صالحة' });
  }
  try {
    const [created] = await db
      .insert(offers)
      .values({
        title: parsed.data.title,
        description: parsed.data.description,
        discountType: parsed.data.discountType,
        discountValue: parsed.data.discountValue,
        minOrderAmount: parsed.data.minOrderAmount,
        applicableProductIds: JSON.stringify(parsed.data.applicableProductIds),
        isActive: parsed.data.isActive,
      })
      .returning();
    res.status(201).json({ offer: created });
  } catch (error) {
    console.error('Create offer failed:', error);
    res.status(500).json({ error: 'تعذر إنشاء العرض' });
  }
});

adminRouter.put('/offers/:id', async (req, res) => {
  const parsed = offerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات العرض غير صالحة' });
  }
  try {
    const [updated] = await db
      .update(offers)
      .set({
        title: parsed.data.title,
        description: parsed.data.description,
        discountType: parsed.data.discountType,
        discountValue: parsed.data.discountValue,
        minOrderAmount: parsed.data.minOrderAmount,
        applicableProductIds: JSON.stringify(parsed.data.applicableProductIds),
        isActive: parsed.data.isActive,
      })
      .where(eq(offers.id, req.params.id))
      .returning();
    if (!updated) return res.status(404).json({ error: 'العرض غير موجود' });
    res.json({ offer: updated });
  } catch (error) {
    console.error('Update offer failed:', error);
    res.status(500).json({ error: 'تعذر تحديث العرض' });
  }
});

adminRouter.delete('/offers/:id', async (req, res) => {
  try {
    await db.delete(offers).where(eq(offers.id, req.params.id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete offer failed:', error);
    res.status(500).json({ error: 'تعذر حذف العرض' });
  }
});

// Settings, Branches, Delivery Zones, Tables
adminRouter.put('/settings', async (req, res) => {
  const parsed = settingsSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'بيانات الإعدادات غير صالحة' });
  }
  try {
    const [existing] = await db.select().from(restaurantSettings).limit(1);
    if (!existing) return res.status(404).json({ error: 'الإعدادات غير موجودة' });

    const [updated] = await db
      .update(restaurantSettings)
      .set({
        ...parsed.data,
        updatedAt: new Date(),
      })
      .where(eq(restaurantSettings.id, existing.id))
      .returning();
    res.json({ settings: updated });
  } catch (error) {
    console.error('Update settings failed:', error);
    res.status(500).json({ error: 'تعذر حفظ الإعدادات' });
  }
});

adminRouter.post('/zones', async (req, res) => {
  try {
    const { name, fee, estimatedMinutes, branchId } = req.body as {
      name?: string;
      fee?: number;
      estimatedMinutes?: number;
      branchId?: string | null;
    };
    if (!name || name.trim().length < 2) {
      return res.status(400).json({ error: 'اسم المنطقة مطلوب' });
    }
    const existingZones = await db
      .select({ sortOrder: deliveryZones.sortOrder })
      .from(deliveryZones);
    const nextOrder =
      existingZones.reduce((max, z) => Math.max(max, z.sortOrder || 0), 0) + 1;
    const [created] = await db
      .insert(deliveryZones)
      .values({
        branchId: branchId || null,
        name: name.trim(),
        fee: Math.max(0, Math.round(Number(fee) || 0)),
        estimatedMinutes: Math.max(5, Math.round(Number(estimatedMinutes) || 35)),
        isActive: true,
        sortOrder: nextOrder,
      })
      .returning();
    res.status(201).json({ zone: created });
  } catch (error) {
    console.error('Create zone failed:', error);
    res.status(500).json({ error: 'تعذر إضافة منطقة التوصيل' });
  }
});

adminRouter.delete('/zones/:id', async (req, res) => {
  try {
    await db.delete(deliveryZones).where(eq(deliveryZones.id, req.params.id));
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: 'تعذر حذف المنطقة' });
  }
});

adminRouter.post('/branches', async (req, res) => {
  const parsed = branchSchema.safeParse({
    ...req.body,
    phonePrimary: req.body?.phonePrimary || req.body?.phone || '',
  });
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message || 'بيانات الفرع غير مكتملة' });
  }

  try {
    const data = parsed.data;
    const whatsappNormalized = normalizeWhatsAppPhone(
      data.whatsappNumber || data.phonePrimary
    );

    const existingRows = await db
      .select({ branchOrder: branches.branchOrder })
      .from(branches);
    const maxOrder = existingRows.reduce((m, r) => Math.max(m, r.branchOrder || 0), 0);
    const orderTaken = existingRows.some((r) => r.branchOrder === data.branchOrder);
    const resolvedOrder = orderTaken ? maxOrder + 1 : data.branchOrder;

    const [created] = await db
      .insert(branches)
      .values({
        branchOrder: resolvedOrder,
        name: data.name,
        address: data.address,
        phone: data.phonePrimary,
        phonePrimary: data.phonePrimary,
        phoneSecondary: data.phoneSecondary,
        whatsappNumber: whatsappNormalized,
        openingHours: data.openingHours,
        isOpen: data.isOpen,
        isActive: data.isActive,
        sortOrder: resolvedOrder,
      })
      .returning();
    res.status(201).json({ branch: created });
  } catch (error) {
    console.error('Create branch failed:', error);
    res.status(500).json({ error: 'تعذر إضافة الفرع' });
  }
});

adminRouter.put('/branches/:id', async (req, res) => {
  const parsed = branchSchema.safeParse({
    ...req.body,
    phonePrimary: req.body?.phonePrimary || req.body?.phone || '',
  });
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message || 'بيانات الفرع غير صالحة' });
  }

  try {
    const data = parsed.data;
    const whatsappNormalized = normalizeWhatsAppPhone(
      data.whatsappNumber || data.phonePrimary
    );

    const [updated] = await db
      .update(branches)
      .set({
        branchOrder: data.branchOrder,
        name: data.name,
        address: data.address,
        phone: data.phonePrimary,
        phonePrimary: data.phonePrimary,
        phoneSecondary: data.phoneSecondary,
        whatsappNumber: whatsappNormalized,
        openingHours: data.openingHours,
        isOpen: data.isOpen,
        isActive: data.isActive,
        sortOrder: data.branchOrder,
      })
      .where(eq(branches.id, req.params.id))
      .returning();

    if (!updated) {
      return res.status(404).json({ error: 'الفرع غير موجود' });
    }
    res.json({ branch: updated });
  } catch (error) {
    console.error('Update branch failed:', error);
    res.status(500).json({ error: 'تعذر تحديث بيانات الفرع' });
  }
});

adminRouter.patch('/branches/:id/toggle', async (req, res) => {
  try {
    const { isOpen, isActive } = req.body as { isOpen?: boolean; isActive?: boolean };
    const [existing] = await db
      .select()
      .from(branches)
      .where(eq(branches.id, req.params.id))
      .limit(1);
    if (!existing) {
      return res.status(404).json({ error: 'الفرع غير موجود' });
    }

    const [updated] = await db
      .update(branches)
      .set({
        isOpen: typeof isOpen === 'boolean' ? isOpen : existing.isOpen,
        isActive: typeof isActive === 'boolean' ? isActive : existing.isActive,
      })
      .where(eq(branches.id, req.params.id))
      .returning();

    res.json({ branch: updated });
  } catch (error) {
    console.error('Toggle branch status failed:', error);
    res.status(500).json({ error: 'تعذر تحديث حالة الفرع' });
  }
});

adminRouter.delete('/branches/:id', async (req, res) => {
  try {
    await db.delete(branches).where(eq(branches.id, req.params.id));
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: 'تعذر حذف الفرع' });
  }
});
