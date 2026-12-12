import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// 1. Profiles (Legacy reference table preserved)
export const profiles = pgTable(
  'profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull(),
    fullName: text('full_name').default('').notNull(),
    role: text('role').default('customer').notNull(), // 'admin' | 'staff' | 'customer'
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('profiles_email_idx').on(table.email)]
);

// 1b. Users (Username + Password accounts with ADMIN / USER roles)
export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    username: text('username').notNull().unique(),
    email: text('email'),
    displayName: text('display_name').default('').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: text('role').default('USER').notNull(), // 'ADMIN' | 'USER'
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('users_username_idx').on(table.username),
    index('users_email_idx').on(table.email),
  ]
);

// 1c. Persistent Server-Side Sessions
export const userSessions = pgTable(
  'user_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('user_sessions_user_idx').on(table.userId),
    index('user_sessions_token_idx').on(table.tokenHash),
  ]
);

// 1d. Uploaded Media Assets (Serverless-safe storage in PostgreSQL)
export const mediaAssets = pgTable('media_assets', {
  id: uuid('id').defaultRandom().primaryKey(),
  mimeType: text('mime_type').notNull(),
  dataBase64: text('data_base64').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 2. Restaurant Settings
export const restaurantSettings = pgTable('restaurant_settings', {
  id: uuid('id').defaultRandom().primaryKey(),
  nameAr: text('name_ar').default('مطعم بيروت').notNull(),
  nameEn: text('name_en').default('Beirut Restaurant').notNull(),
  logoUrl: text('logo_url').default('/assets/aistudio/image_96bd9560.png').notNull(),
  whatsappNumber: text('whatsapp_number').default('9647700000000').notNull(),
  isOpen: boolean('is_open').default(true).notNull(),
  openingHours: text('opening_hours').default('10:00 ص – 1:00 ص').notNull(),
  defaultDeliveryFee: integer('default_delivery_fee').default(3000).notNull(),
  minOrderAmount: integer('min_order_amount').default(5000).notNull(),
  deliveryEnabled: boolean('delivery_enabled').default(true).notNull(),
  pickupEnabled: boolean('pickup_enabled').default(true).notNull(),
  dineInEnabled: boolean('dine_in_enabled').default(true).notNull(),
  cashOnDeliveryEnabled: boolean('cash_on_delivery_enabled').default(true).notNull(),
  cashOnPickupEnabled: boolean('cash_on_pickup_enabled').default(true).notNull(),
  currency: text('currency').default('IQD').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 3. Branches
export const branches = pgTable(
  'branches',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    branchOrder: integer('branch_order').default(1).notNull(),
    name: text('name').notNull(),
    address: text('address').notNull(),
    phone: text('phone').default('').notNull(),
    phonePrimary: text('phone_primary').default('').notNull(),
    phoneSecondary: text('phone_secondary').default('').notNull(),
    whatsappNumber: text('whatsapp_number').default('').notNull(),
    openingHours: text('opening_hours').default('10:00 ص – 1:00 ص').notNull(),
    isOpen: boolean('is_open').default(true).notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    sortOrder: integer('sort_order').default(0).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('branches_branch_order_uidx').on(table.branchOrder),
    index('branches_active_order_idx').on(table.isActive, table.branchOrder, table.sortOrder),
  ]
);

// 4. Categories
export const categories = pgTable(
  'categories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    sortOrder: integer('sort_order').default(0).notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('categories_sort_idx').on(table.sortOrder)]
);

// 5. Products
export const products = pgTable(
  'products',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'cascade' }),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    description: text('description').default('').notNull(),
    ingredients: text('ingredients').default('').notNull(),
    price: integer('price').notNull(), // in IQD integer
    imageUrl: text('image_url').default('').notNull(),
    visualKey: text('visual_key').default('').notNull(),
    isAvailable: boolean('is_available').default(true).notNull(),
    isVisible: boolean('is_visible').default(true).notNull(),
    isFeatured: boolean('is_featured').default(false).notNull(),
    requiresCustomization: boolean('requires_customization').default(false).notNull(),
    sortOrder: integer('sort_order').default(0).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('products_category_idx').on(table.categoryId),
    index('products_sort_idx').on(table.sortOrder),
  ]
);

// 6. Product Images
export const productImages = pgTable('product_images', {
  id: uuid('id').defaultRandom().primaryKey(),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id, { onDelete: 'cascade' }),
  imageUrl: text('image_url').notNull(),
  isPrimary: boolean('is_primary').default(false).notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 7. Product Variants (Sizes / Options)
export const productVariants = pgTable(
  'product_variants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    groupName: text('group_name').default('الحجم').notNull(),
    name: text('name').notNull(),
    priceDelta: integer('price_delta').default(0).notNull(), // added to base price, or absolute via priceOverride
    priceOverride: integer('price_override'), // if set, replaces base price
    isDefault: boolean('is_default').default(false).notNull(),
    isRequired: boolean('is_required').default(true).notNull(),
    sortOrder: integer('sort_order').default(0).notNull(),
  },
  (table) => [index('variants_product_idx').on(table.productId)]
);

// 8. Addons
export const addons = pgTable('addons', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  price: integer('price').default(0).notNull(),
  isAvailable: boolean('is_available').default(true).notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 9. Product Addons (Many-to-Many)
export const productAddons = pgTable(
  'product_addons',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    addonId: uuid('addon_id')
      .notNull()
      .references(() => addons.id, { onDelete: 'cascade' }),
    isRequired: boolean('is_required').default(false).notNull(),
    maxSelect: integer('max_select').default(5).notNull(),
  },
  (table) => [
    uniqueIndex('product_addons_unique_idx').on(table.productId, table.addonId),
  ]
);

// 10. Offers & Discounts
export const offers = pgTable('offers', {
  id: uuid('id').defaultRandom().primaryKey(),
  title: text('title').notNull(),
  description: text('description').default('').notNull(),
  discountType: text('discount_type').default('percentage').notNull(), // 'percentage' | 'fixed'
  discountValue: integer('discount_value').default(0).notNull(),
  minOrderAmount: integer('min_order_amount').default(0).notNull(),
  applicableProductIds: text('applicable_product_ids').default('[]').notNull(), // JSON array of UUIDs (empty = all)
  startsAt: timestamp('starts_at'),
  endsAt: timestamp('ends_at'),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 11. Customers
export const customers = pgTable(
  'customers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    phone: text('phone').notNull().unique(),
    lastAddress: text('last_address').default('').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('customers_phone_idx').on(table.phone)]
);

// 12. Delivery Zones
export const deliveryZones = pgTable(
  'delivery_zones',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    branchId: uuid('branch_id').references(() => branches.id, {
      onDelete: 'set null',
    }),
    name: text('name').notNull(),
    fee: integer('fee').default(3000).notNull(),
    estimatedMinutes: integer('estimated_minutes').default(35).notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    sortOrder: integer('sort_order').default(0).notNull(),
  },
  (table) => [index('delivery_zones_branch_idx').on(table.branchId, table.sortOrder)]
);

// 13. Restaurant Tables
export const restaurantTables = pgTable('restaurant_tables', {
  id: uuid('id').defaultRandom().primaryKey(),
  tableNumber: text('table_number').notNull().unique(),
  label: text('label').default('').notNull(),
  capacity: integer('capacity').default(4).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
});

// 14. Orders
export const orders = pgTable(
  'orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderNumber: text('order_number').notNull().unique(),
    customerId: uuid('customer_id').references(() => customers.id, {
      onDelete: 'set null',
    }),
    customerName: text('customer_name').notNull(),
    customerPhone: text('customer_phone').notNull(),
    fulfillmentType: text('fulfillment_type').notNull(), // 'delivery' | 'pickup' | 'dine_in'
    paymentMethod: text('payment_method').notNull(), // 'cash_on_delivery' | 'cash_on_pickup'
    branchId: uuid('branch_id').references(() => branches.id, {
      onDelete: 'set null',
    }),
    branchName: text('branch_name').default('').notNull(),
    deliveryZoneId: uuid('delivery_zone_id').references(() => deliveryZones.id, {
      onDelete: 'set null',
    }),
    deliveryZoneName: text('delivery_zone_name').default('').notNull(),
    deliveryAddress: text('delivery_address').default('').notNull(),
    nearestLandmark: text('nearest_landmark').default('').notNull(),
    deliveryNotes: text('delivery_notes').default('').notNull(),
    pickupTime: text('pickup_time').default('').notNull(),
    tableNumber: text('table_number').default('').notNull(),
    subtotal: integer('subtotal').notNull(),
    deliveryFee: integer('delivery_fee').default(0).notNull(),
    discountAmount: integer('discount_amount').default(0).notNull(),
    totalAmount: integer('total_amount').notNull(),
    appliedOfferTitle: text('applied_offer_title').default('').notNull(),
    status: text('status').default('new').notNull(), // 'new' | 'reviewed' | 'preparing' | 'ready' | 'out_for_delivery' | 'completed' | 'cancelled'
    whatsappMessage: text('whatsapp_message').default('').notNull(),
    whatsappLaunchedAt: timestamp('whatsapp_launched_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('orders_status_idx').on(table.status),
    index('orders_created_idx').on(table.createdAt),
  ]
);

// 15. Order Items (Immutable price snapshot at order time)
export const orderItems = pgTable(
  'order_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: uuid('product_id').references(() => products.id, {
      onDelete: 'set null',
    }),
    productName: text('product_name').notNull(),
    variantId: uuid('variant_id').references(() => productVariants.id, {
      onDelete: 'set null',
    }),
    variantName: text('variant_name').default('').notNull(),
    unitPrice: integer('unit_price').notNull(), // snapshot base/variant unit price
    addonsTotal: integer('addons_total').default(0).notNull(),
    quantity: integer('quantity').notNull(),
    lineTotal: integer('line_total').notNull(),
    notes: text('notes').default('').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('order_items_order_idx').on(table.orderId)]
);

// 16. Order Item Addons (Immutable snapshot)
export const orderItemAddons = pgTable(
  'order_item_addons',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderItemId: uuid('order_item_id')
      .notNull()
      .references(() => orderItems.id, { onDelete: 'cascade' }),
    addonId: uuid('addon_id').references(() => addons.id, {
      onDelete: 'set null',
    }),
    addonName: text('addon_name').notNull(),
    addonPrice: integer('addon_price').notNull(),
  },
  (table) => [index('order_item_addons_item_idx').on(table.orderItemId)]
);

// Relations
export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, {
    fields: [products.categoryId],
    references: [categories.id],
  }),
  images: many(productImages),
  variants: many(productVariants),
  productAddons: many(productAddons),
}));

export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, {
    fields: [productImages.productId],
    references: [products.id],
  }),
}));

export const productVariantsRelations = relations(productVariants, ({ one }) => ({
  product: one(products, {
    fields: [productVariants.productId],
    references: [products.id],
  }),
}));

export const addonsRelations = relations(addons, ({ many }) => ({
  productAddons: many(productAddons),
}));

export const productAddonsRelations = relations(productAddons, ({ one }) => ({
  product: one(products, {
    fields: [productAddons.productId],
    references: [products.id],
  }),
  addon: one(addons, {
    fields: [productAddons.addonId],
    references: [addons.id],
  }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  customer: one(customers, {
    fields: [orders.customerId],
    references: [customers.id],
  }),
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one, many }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  addons: many(orderItemAddons),
}));

export const orderItemAddonsRelations = relations(orderItemAddons, ({ one }) => ({
  orderItem: one(orderItems, {
    fields: [orderItemAddons.orderItemId],
    references: [orderItems.id],
  }),
}));
