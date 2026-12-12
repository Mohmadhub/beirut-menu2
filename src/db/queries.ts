import { asc, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  addons,
  branches,
  categories,
  deliveryZones,
  offers,
  orderItemAddons,
  orderItems,
  orders,
  productAddons,
  productVariants,
  products,
  restaurantSettings,
  restaurantTables,
} from './schema.ts';
import { ensureSeedData } from './seed.ts';
import { OFFICIAL_BASRA_DELIVERY_ZONES } from '../data/fallbackMenu.ts';
import type {
  MenuResponseDTO,
  OfferDTO,
  OrderDTO,
  ProductDTO,
} from '../types/menu.ts';

function parseProductIds(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export async function getPublicMenuData(): Promise<MenuResponseDTO> {
  try {
    await ensureSeedData();

    const [
      settingsRows,
      categoryRows,
      productRows,
      variantRows,
      productAddonRows,
      addonRows,
      branchRows,
      zoneRows,
      tableRows,
      offerRows,
    ] = await Promise.all([
      db.select().from(restaurantSettings).limit(1),
      db
        .select()
        .from(categories)
        .where(eq(categories.isActive, true))
        .orderBy(asc(categories.sortOrder), asc(categories.name)),
      db
        .select()
        .from(products)
        .where(eq(products.isVisible, true))
        .orderBy(asc(products.sortOrder), asc(products.name)),
      db.select().from(productVariants).orderBy(asc(productVariants.sortOrder)),
      db.select().from(productAddons),
      db.select().from(addons).where(eq(addons.isAvailable, true)).orderBy(asc(addons.sortOrder)),
      db
        .select()
        .from(branches)
        .where(eq(branches.isActive, true))
        .orderBy(asc(branches.branchOrder), asc(branches.sortOrder)),
      db
        .select()
        .from(deliveryZones)
        .where(eq(deliveryZones.isActive, true))
        .orderBy(asc(deliveryZones.sortOrder), asc(deliveryZones.name)),
      db
        .select()
        .from(restaurantTables)
        .where(eq(restaurantTables.isActive, true))
        .orderBy(asc(restaurantTables.tableNumber)),
      db.select().from(offers).where(eq(offers.isActive, true)),
    ]);

    const addonMap = new Map(addonRows.map((a) => [a.id, a]));
    const variantsByProduct = new Map<string, typeof variantRows>();
    for (const v of variantRows) {
      const list = variantsByProduct.get(v.productId) || [];
      list.push(v);
      variantsByProduct.set(v.productId, list);
    }

    const addonsByProduct = new Map<string, ProductDTO['addons']>();
    for (const pa of productAddonRows) {
      const addon = addonMap.get(pa.addonId);
      if (!addon) continue;
      const list = addonsByProduct.get(pa.productId) || [];
      list.push({
        id: pa.id,
        productId: pa.productId,
        addonId: pa.addonId,
        isRequired: pa.isRequired,
        maxSelect: pa.maxSelect,
        addon,
      });
      addonsByProduct.set(pa.productId, list);
    }

    const activeCategoryIds = new Set(categoryRows.map((c) => c.id));
    const hydratedProducts: ProductDTO[] = productRows
      .filter((p) => activeCategoryIds.has(p.categoryId))
      .map((p) => ({
        ...p,
        variants: variantsByProduct.get(p.id) || [],
        addons: addonsByProduct.get(p.id) || [],
      }));

    const mappedOffers: OfferDTO[] = offerRows.map((o) => ({
      id: o.id,
      title: o.title,
      description: o.description,
      discountType: o.discountType === 'fixed' ? 'fixed' : 'percentage',
      discountValue: o.discountValue,
      minOrderAmount: o.minOrderAmount,
      applicableProductIds: parseProductIds(o.applicableProductIds),
      isActive: o.isActive,
    }));

    return {
      settings: settingsRows[0],
      categories: categoryRows,
      products: hydratedProducts,
      branches: branchRows,
      deliveryZones: zoneRows.length > 0 ? zoneRows : OFFICIAL_BASRA_DELIVERY_ZONES,
      tables: tableRows,
      offers: mappedOffers,
    };
  } catch (error) {
    console.error('Failed to query public menu data:', error);
    throw new Error('تعذر تحميل بيانات المنيو، يرجى المحاولة مجدداً.', { cause: error });
  }
}

export async function getOrderByNumber(orderNumber: string): Promise<OrderDTO | null> {
  try {
    const orderRows = await db
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, orderNumber))
      .limit(1);

    if (orderRows.length === 0) return null;
    const order = orderRows[0];

    const itemRows = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, order.id));

    const itemsWithAddons = await Promise.all(
      itemRows.map(async (item) => {
        const itemAddons = await db
          .select()
          .from(orderItemAddons)
          .where(eq(orderItemAddons.orderItemId, item.id));
        return {
          ...item,
          addons: itemAddons.map((a) => ({
            id: a.id,
            addonName: a.addonName,
            addonPrice: a.addonPrice,
          })),
        };
      })
    );

    return {
      ...order,
      fulfillmentType: order.fulfillmentType as OrderDTO['fulfillmentType'],
      paymentMethod: order.paymentMethod as OrderDTO['paymentMethod'],
      status: order.status as OrderDTO['status'],
      createdAt: order.createdAt.toISOString(),
      items: itemsWithAddons,
    };
  } catch (error) {
    console.error('Failed to fetch order by number:', error);
    throw new Error('تعذر جلب تفاصيل الطلب.', { cause: error });
  }
}

export async function getAdminAllOrders(): Promise<OrderDTO[]> {
  try {
    const orderRows = await db.select().from(orders).orderBy(desc(orders.createdAt)).limit(100);
    const allItems = await db.select().from(orderItems);
    const allItemAddons = await db.select().from(orderItemAddons);

    const addonsByItem = new Map<string, { id: string; addonName: string; addonPrice: number }[]>();
    for (const a of allItemAddons) {
      const list = addonsByItem.get(a.orderItemId) || [];
      list.push({ id: a.id, addonName: a.addonName, addonPrice: a.addonPrice });
      addonsByItem.set(a.orderItemId, list);
    }

    const itemsByOrder = new Map<string, OrderDTO['items']>();
    for (const item of allItems) {
      const list = itemsByOrder.get(item.orderId) || [];
      list.push({
        id: item.id,
        productId: item.productId,
        productName: item.productName,
        variantName: item.variantName,
        unitPrice: item.unitPrice,
        addonsTotal: item.addonsTotal,
        quantity: item.quantity,
        lineTotal: item.lineTotal,
        notes: item.notes,
        addons: addonsByItem.get(item.id) || [],
      });
      itemsByOrder.set(item.orderId, list);
    }

    return orderRows.map((o) => ({
      ...o,
      fulfillmentType: o.fulfillmentType as OrderDTO['fulfillmentType'],
      paymentMethod: o.paymentMethod as OrderDTO['paymentMethod'],
      status: o.status as OrderDTO['status'],
      createdAt: o.createdAt.toISOString(),
      items: itemsByOrder.get(o.id) || [],
    }));
  } catch (error) {
    console.error('Failed to list admin orders:', error);
    throw new Error('تعذر تحميل الطلبات.', { cause: error });
  }
}
