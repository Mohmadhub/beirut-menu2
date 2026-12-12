import { Router } from 'express';
import { asc, eq, inArray, sql } from 'drizzle-orm';
import crypto from 'node:crypto';
import { db } from '../db/index.ts';
import {
  addons,
  branches,
  customers,
  deliveryZones,
  mediaAssets,
  offers,
  orderItemAddons,
  orderItems,
  orders,
  productVariants,
  products,
  restaurantSettings,
} from '../db/schema.ts';
import { isDatabaseConfigured } from '../db/poolConfig.ts';
import { getOrderByNumber, getPublicMenuData } from '../db/queries.ts';
import { createOrderSchema } from '../schemas/order.ts';
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
  calculateItemUnitPrice,
  calculateLineTotal,
  calculateOrderTotals,
  formatIQD,
  resolveBranchWhatsAppNumber,
} from '../utils/pricing.ts';
import type { OfferDTO } from '../types/menu.ts';

export const publicRouter = Router();

publicRouter.get('/health', (_req, res) => {
  res.json({
    ok: true,
    dbConfigured: isDatabaseConfigured(process.env),
    runtime: process.env.VERCEL ? 'vercel' : 'node',
  });
});

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

publicRouter.get('/uploads/:id', async (req, res) => {
  const id = req.params.id;
  if (!UUID_REGEX.test(id)) {
    return res.status(404).json({ error: 'الصورة غير موجودة' });
  }
  try {
    const [asset] = await db
      .select({
        mimeType: mediaAssets.mimeType,
        dataBase64: mediaAssets.dataBase64,
      })
      .from(mediaAssets)
      .where(eq(mediaAssets.id, id))
      .limit(1);

    if (!asset) {
      return res.status(404).json({ error: 'الصورة غير موجودة' });
    }

    const buffer = Buffer.from(asset.dataBase64, 'base64');
    res.setHeader('Content-Type', asset.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.send(buffer);
  } catch (error) {
    console.error('Failed to serve media asset:', error);
    return res.status(500).json({ error: 'تعذر تحميل الصورة' });
  }
});

publicRouter.get('/menu', async (_req, res) => {
  try {
    const data = await getPublicMenuData();
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'تعذر تحميل المنيو' });
  }
});

publicRouter.get('/orders/:orderNumber', async (req, res) => {
  try {
    const order = await getOrderByNumber(req.params.orderNumber);
    if (!order) {
      return res.status(404).json({ error: 'الطلب غير موجود' });
    }
    const [settings] = await db.select().from(restaurantSettings).limit(1);
    const branchRow = order.branchId
      ? (await db.select().from(branches).where(eq(branches.id, order.branchId)).limit(1))[0]
      : undefined;
    const targetPhone = resolveBranchWhatsAppNumber(
      branchRow,
      settings?.whatsappNumber || '9647806559944'
    );
    const whatsappUrl = targetPhone
      ? buildWhatsAppUrl(targetPhone, order.whatsappMessage)
      : '';
    res.json({ order: { ...order, whatsappUrl } });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'تعذر جلب الطلب' });
  }
});

publicRouter.post('/orders', async (req, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    const firstErr = parsed.error.issues[0]?.message || 'بيانات الطلب غير مكتملة';
    return res.status(400).json({ error: firstErr, issues: parsed.error.issues });
  }

  const input = parsed.data;

  try {
    const [settings] = await db.select().from(restaurantSettings).limit(1);
    if (!settings) {
      return res.status(503).json({ error: 'إعدادات المطعم غير مهيأة بعد' });
    }

    if (!settings.isOpen) {
      return res.status(400).json({ error: 'عذراً، المطعم مغلق حالياً ولا يمكن استقبال الطلبات' });
    }

    if (input.fulfillmentType === 'delivery' && !settings.deliveryEnabled) {
      return res.status(400).json({ error: 'خدمة التوصيل غير متاحة حالياً' });
    }
    if (input.fulfillmentType === 'pickup' && !settings.pickupEnabled) {
      return res.status(400).json({ error: 'خدمة الاستلام من الفرع غير متاحة حالياً' });
    }
    if (input.fulfillmentType === 'dine_in' && !settings.dineInEnabled) {
      return res.status(400).json({ error: 'خدمة الطلب على الطاولة غير متاحة حالياً' });
    }

    const productIds = Array.from(new Set(input.items.map((i) => i.productId)));
    const dbProducts = await db
      .select()
      .from(products)
      .where(inArray(products.id, productIds));
    const productMap = new Map(dbProducts.map((p) => [p.id, p]));

    const variantIds = input.items
      .map((i) => i.variantId)
      .filter((id): id is string => Boolean(id));
    const dbVariants =
      variantIds.length > 0
        ? await db.select().from(productVariants).where(inArray(productVariants.id, variantIds))
        : [];
    const variantMap = new Map(dbVariants.map((v) => [v.id, v]));

    const allAddonIds = Array.from(new Set(input.items.flatMap((i) => i.addonIds)));
    const dbAddons =
      allAddonIds.length > 0
        ? await db.select().from(addons).where(inArray(addons.id, allAddonIds))
        : [];
    const addonMap = new Map(dbAddons.map((a) => [a.id, a]));

    const computedItems: {
      productId: string;
      productName: string;
      variantId: string | null;
      variantName: string;
      unitPrice: number;
      addonsTotal: number;
      quantity: number;
      lineTotal: number;
      notes: string;
      addons: { addonId: string; addonName: string; addonPrice: number }[];
    }[] = [];

    for (const reqItem of input.items) {
      const product = productMap.get(reqItem.productId);
      if (!product || !product.isVisible || !product.isAvailable) {
        return res.status(400).json({
          error: `الطبق "${product?.name || 'المحدد'}" غير متوفر حالياً`,
        });
      }

      let variantName = '';
      let unitPrice = product.price;
      let resolvedVariantId: string | null = null;

      if (reqItem.variantId) {
        const variant = variantMap.get(reqItem.variantId);
        if (!variant || variant.productId !== product.id) {
          return res.status(400).json({ error: `خيار غير صالح للطبق ${product.name}` });
        }
        resolvedVariantId = variant.id;
        variantName = variant.name;
        unitPrice = calculateItemUnitPrice(
          product.price,
          variant.priceDelta,
          variant.priceOverride
        );
      }

      const resolvedAddons: { addonId: string; addonName: string; addonPrice: number }[] = [];
      for (const aId of reqItem.addonIds) {
        const addon = addonMap.get(aId);
        if (addon && addon.isAvailable) {
          resolvedAddons.push({
            addonId: addon.id,
            addonName: addon.name,
            addonPrice: addon.price,
          });
        }
      }

      const addonsTotal = resolvedAddons.reduce((s, a) => s + a.addonPrice, 0);
      const lineTotal = calculateLineTotal(
        unitPrice,
        resolvedAddons.map((a) => a.addonPrice),
        reqItem.quantity
      );

      computedItems.push({
        productId: product.id,
        productName: product.name,
        variantId: resolvedVariantId,
        variantName,
        unitPrice,
        addonsTotal,
        quantity: reqItem.quantity,
        lineTotal,
        notes: reqItem.notes || '',
        addons: resolvedAddons,
      });
    }

    let deliveryFee = 0;
    let deliveryZoneName = '';
    let resolvedZoneId: string | null = null;
    let branchName = '';
    let resolvedBranchId: string | null = null;
    let selectedBranch: typeof branches.$inferSelect | undefined;

    if (input.branchId) {
      const [branch] = await db
        .select()
        .from(branches)
        .where(eq(branches.id, input.branchId))
        .limit(1);
      if (!branch || !branch.isActive) {
        return res.status(400).json({ error: 'الفرع المحدد غير متاح حالياً' });
      }
      if (!branch.isOpen) {
        return res.status(400).json({
          error: `عذراً، ${branch.name} مغلق حالياً، يرجى اختيار فرع آخر مفتوح`,
        });
      }
      selectedBranch = branch;
      branchName = branch.name;
      resolvedBranchId = branch.id;
    } else {
      const [defaultBranch] = await db
        .select()
        .from(branches)
        .where(eq(branches.isActive, true))
        .orderBy(asc(branches.branchOrder), asc(branches.sortOrder))
        .limit(1);
      if (defaultBranch) {
        selectedBranch = defaultBranch;
        branchName = defaultBranch.name;
        resolvedBranchId = defaultBranch.id;
      }
    }

    if (input.fulfillmentType === 'delivery') {
      if (input.deliveryZoneId) {
        const [zone] = await db
          .select()
          .from(deliveryZones)
          .where(eq(deliveryZones.id, input.deliveryZoneId))
          .limit(1);
        if (zone && zone.isActive) {
          if (zone.branchId && resolvedBranchId && zone.branchId !== resolvedBranchId) {
            return res.status(400).json({
              error: 'المنطقة المختارة لا تتبع للفرع المحدد، يرجى اختيار منطقة ضمن نطاق الفرع',
            });
          }
          if (zone.branchId && !resolvedBranchId) {
            const [zoneBranch] = await db
              .select()
              .from(branches)
              .where(eq(branches.id, zone.branchId))
              .limit(1);
            if (zoneBranch && zoneBranch.isActive) {
              selectedBranch = zoneBranch;
              branchName = zoneBranch.name;
              resolvedBranchId = zoneBranch.id;
            }
          }
          deliveryFee = zone.fee;
          deliveryZoneName = zone.name;
          resolvedZoneId = zone.id;
        } else {
          deliveryFee = settings.defaultDeliveryFee;
        }
      } else {
        deliveryFee = settings.defaultDeliveryFee;
      }
    }

    const activeOfferRows = await db.select().from(offers).where(eq(offers.isActive, true));
    const activeOffers: OfferDTO[] = activeOfferRows.map((o) => {
      let productIdsList: string[] = [];
      try {
        const p = JSON.parse(o.applicableProductIds);
        if (Array.isArray(p)) productIdsList = p;
      } catch {
        productIdsList = [];
      }
      return {
        id: o.id,
        title: o.title,
        description: o.description,
        discountType: o.discountType === 'fixed' ? 'fixed' : 'percentage',
        discountValue: o.discountValue,
        minOrderAmount: o.minOrderAmount,
        applicableProductIds: productIdsList,
        isActive: o.isActive,
      };
    });

    const totals = calculateOrderTotals({
      items: computedItems.map((i) => ({ productId: i.productId, lineTotal: i.lineTotal })),
      fulfillmentType: input.fulfillmentType,
      deliveryFee,
      offers: activeOffers,
      promoCode: input.promoCode,
    });

    if (
      input.fulfillmentType === 'delivery' &&
      settings.minOrderAmount > 0 &&
      totals.subtotal < settings.minOrderAmount
    ) {
      return res.status(400).json({
        error: `الحد الأدنى لطلبات التوصيل هو ${formatIQD(settings.minOrderAmount)}`,
      });
    }

    const countResult = await db.execute(sql`SELECT COUNT(*)::int AS cnt FROM orders`);
    const existingCount = Number((countResult.rows?.[0] as any)?.cnt || 0);
    const suffix = crypto.randomInt(10, 99);
    const orderNumber = `BRT-${1001 + existingCount}${suffix}`;

    const whatsappMessage = buildWhatsAppOrderMessage({
      orderNumber,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      fulfillmentType: input.fulfillmentType,
      paymentMethod: input.paymentMethod,
      branchName,
      deliveryZoneName,
      deliveryAddress: input.deliveryAddress,
      nearestLandmark: input.nearestLandmark,
      deliveryNotes: input.deliveryNotes,
      pickupTime: input.pickupTime,
      tableNumber: input.tableNumber,
      items: computedItems,
      subtotal: totals.subtotal,
      deliveryFee: totals.deliveryFee,
      discountAmount: totals.discountAmount,
      appliedOfferTitle: totals.appliedOfferTitle,
      totalAmount: totals.totalAmount,
    });

    const createdOrder = await db.transaction(async (tx) => {
      const [customer] = await tx
        .insert(customers)
        .values({
          name: input.customerName,
          phone: input.customerPhone,
          lastAddress: input.deliveryAddress || '',
        })
        .onConflictDoUpdate({
          target: customers.phone,
          set: {
            name: input.customerName,
            lastAddress: input.deliveryAddress || '',
            updatedAt: new Date(),
          },
        })
        .returning();

      const [order] = await tx
        .insert(orders)
        .values({
          orderNumber,
          customerId: customer.id,
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          fulfillmentType: input.fulfillmentType,
          paymentMethod: input.paymentMethod,
          branchId: resolvedBranchId,
          branchName,
          deliveryZoneId: resolvedZoneId,
          deliveryZoneName,
          deliveryAddress: input.deliveryAddress || '',
          nearestLandmark: input.nearestLandmark || '',
          deliveryNotes: input.deliveryNotes || '',
          pickupTime: input.pickupTime || '',
          tableNumber: input.tableNumber || '',
          subtotal: totals.subtotal,
          deliveryFee: totals.deliveryFee,
          discountAmount: totals.discountAmount,
          totalAmount: totals.totalAmount,
          appliedOfferTitle: totals.appliedOfferTitle,
          status: 'new',
          whatsappMessage,
          whatsappLaunchedAt: new Date(),
        })
        .returning();

      const savedItems = [];
      for (const item of computedItems) {
        const [savedItem] = await tx
          .insert(orderItems)
          .values({
            orderId: order.id,
            productId: item.productId,
            productName: item.productName,
            variantId: item.variantId,
            variantName: item.variantName,
            unitPrice: item.unitPrice,
            addonsTotal: item.addonsTotal,
            quantity: item.quantity,
            lineTotal: item.lineTotal,
            notes: item.notes,
          })
          .returning();

        const savedAddons = [];
        if (item.addons.length > 0) {
          const insertedAddons = await tx
            .insert(orderItemAddons)
            .values(
              item.addons.map((a) => ({
                orderItemId: savedItem.id,
                addonId: a.addonId,
                addonName: a.addonName,
                addonPrice: a.addonPrice,
              }))
            )
            .returning();
          savedAddons.push(...insertedAddons);
        }

        savedItems.push({
          ...savedItem,
          addons: savedAddons.map((a) => ({
            id: a.id,
            addonName: a.addonName,
            addonPrice: a.addonPrice,
          })),
        });
      }

      return {
        ...order,
        createdAt: order.createdAt.toISOString(),
        items: savedItems,
      };
    });

    const targetWhatsapp = resolveBranchWhatsAppNumber(
      selectedBranch,
      settings.whatsappNumber
    );
    const whatsappUrl = buildWhatsAppUrl(targetWhatsapp, whatsappMessage);

    res.status(201).json({
      order: {
        ...createdOrder,
        whatsappUrl,
      },
      whatsappUrl,
    });
  } catch (error: any) {
    console.error('Failed to create order:', error);
    res.status(500).json({ error: 'تعذر حفظ الطلب في قاعدة البيانات، يرجى المحاولة مجدداً' });
  }
});
