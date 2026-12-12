import { sql } from 'drizzle-orm';
import { db } from './index.ts';

let schemaReadyPromise: Promise<void> | null = null;

/**
 * Ensures all required PostgreSQL tables exist when deploying to a fresh
 * database (e.g. a new Neon/Supabase/Vercel Postgres instance) before
 * seeding runs. All statements use IF NOT EXISTS so existing databases are
 * left untouched.
 */
export async function ensureSchemaReady(): Promise<void> {
  if (schemaReadyPromise) {
    return schemaReadyPromise;
  }

  schemaReadyPromise = (async () => {
    try {
      const checkRes = await db.execute(sql`
        SELECT
          to_regclass('public.users') AS users_tbl,
          to_regclass('public.user_sessions') AS sessions_tbl,
          to_regclass('public.media_assets') AS media_tbl,
          to_regclass('public.categories') AS categories_tbl,
          to_regclass('public.products') AS products_tbl,
          to_regclass('public.orders') AS orders_tbl,
          (
            SELECT COUNT(*)::int
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'branches'
              AND column_name IN (
                'branch_order',
                'phone_primary',
                'phone_secondary',
                'whatsapp_number',
                'opening_hours',
                'is_open'
              )
          ) AS branches_new_cols,
          (
            SELECT COUNT(*)::int
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'delivery_zones'
              AND column_name = 'branch_id'
          ) AS zones_branch_col
      `);
      const row = (checkRes.rows?.[0] || {}) as Record<string, unknown>;
      if (
        row.users_tbl &&
        row.sessions_tbl &&
        row.media_tbl &&
        row.categories_tbl &&
        row.products_tbl &&
        row.orders_tbl &&
        Number(row.branches_new_cols || 0) === 6 &&
        Number(row.zones_branch_col || 0) === 1
      ) {
        return;
      }
    } catch {
      // Fall through to schema creation / column upgrade attempt
    }

    try {
      await db.execute(sql`CREATE EXTENSION IF NOT EXISTS pgcrypto;`);
    } catch {
      // Some managed Postgres providers disallow CREATE EXTENSION; gen_random_uuid() is built into PG 13+.
    }

    try {
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS users (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          username text NOT NULL UNIQUE,
          email text,
          display_name text NOT NULL DEFAULT '',
          password_hash text NOT NULL,
          role text NOT NULL DEFAULT 'USER',
          created_at timestamp NOT NULL DEFAULT now(),
          updated_at timestamp NOT NULL DEFAULT now()
        );

        CREATE INDEX IF NOT EXISTS users_username_idx ON users (username);
        CREATE INDEX IF NOT EXISTS users_email_idx ON users (email);

        CREATE TABLE IF NOT EXISTS user_sessions (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          token_hash text NOT NULL UNIQUE,
          expires_at timestamp NOT NULL,
          created_at timestamp NOT NULL DEFAULT now()
        );

        CREATE INDEX IF NOT EXISTS user_sessions_user_idx ON user_sessions (user_id);
        CREATE INDEX IF NOT EXISTS user_sessions_token_idx ON user_sessions (token_hash);

        CREATE TABLE IF NOT EXISTS media_assets (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          mime_type text NOT NULL,
          data_base64 text NOT NULL,
          created_at timestamp NOT NULL DEFAULT now()
        );

        CREATE TABLE IF NOT EXISTS restaurant_settings (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          name_ar text NOT NULL DEFAULT 'مطعم بيروت',
          name_en text NOT NULL DEFAULT 'Beirut Restaurant',
          logo_url text NOT NULL DEFAULT '/assets/aistudio/image_96bd9560.png',
          whatsapp_number text NOT NULL DEFAULT '9647700000000',
          is_open boolean NOT NULL DEFAULT true,
          opening_hours text NOT NULL DEFAULT '10:00 ص – 1:00 ص',
          default_delivery_fee integer NOT NULL DEFAULT 3000,
          min_order_amount integer NOT NULL DEFAULT 5000,
          delivery_enabled boolean NOT NULL DEFAULT true,
          pickup_enabled boolean NOT NULL DEFAULT true,
          dine_in_enabled boolean NOT NULL DEFAULT true,
          cash_on_delivery_enabled boolean NOT NULL DEFAULT true,
          cash_on_pickup_enabled boolean NOT NULL DEFAULT true,
          currency text NOT NULL DEFAULT 'IQD',
          updated_at timestamp NOT NULL DEFAULT now()
        );

        CREATE TABLE IF NOT EXISTS branches (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          branch_order integer NOT NULL DEFAULT 1,
          name text NOT NULL,
          address text NOT NULL,
          phone text NOT NULL DEFAULT '',
          phone_primary text NOT NULL DEFAULT '',
          phone_secondary text NOT NULL DEFAULT '',
          whatsapp_number text NOT NULL DEFAULT '',
          opening_hours text NOT NULL DEFAULT '10:00 ص – 1:00 ص',
          is_open boolean NOT NULL DEFAULT true,
          is_active boolean NOT NULL DEFAULT true,
          sort_order integer NOT NULL DEFAULT 0,
          created_at timestamp NOT NULL DEFAULT now()
        );

        ALTER TABLE branches ADD COLUMN IF NOT EXISTS branch_order integer NOT NULL DEFAULT 1;
        ALTER TABLE branches ADD COLUMN IF NOT EXISTS phone_primary text NOT NULL DEFAULT '';
        ALTER TABLE branches ADD COLUMN IF NOT EXISTS phone_secondary text NOT NULL DEFAULT '';
        ALTER TABLE branches ADD COLUMN IF NOT EXISTS whatsapp_number text NOT NULL DEFAULT '';
        ALTER TABLE branches ADD COLUMN IF NOT EXISTS opening_hours text NOT NULL DEFAULT '10:00 ص – 1:00 ص';
        ALTER TABLE branches ADD COLUMN IF NOT EXISTS is_open boolean NOT NULL DEFAULT true;

        DELETE FROM branches WHERE name IN ('فرع المنصور الرئيسي', 'فرع الكرادة');

        WITH ordered_branches AS (
          SELECT id, ROW_NUMBER() OVER (ORDER BY branch_order, sort_order, created_at, id) AS rn
          FROM branches
        )
        UPDATE branches b
        SET branch_order = o.rn
        FROM ordered_branches o
        WHERE b.id = o.id AND b.branch_order IS DISTINCT FROM o.rn;

        CREATE UNIQUE INDEX IF NOT EXISTS branches_branch_order_uidx ON branches (branch_order);
        CREATE INDEX IF NOT EXISTS branches_active_order_idx ON branches (is_active, branch_order, sort_order);

        CREATE TABLE IF NOT EXISTS categories (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          slug text NOT NULL UNIQUE,
          name text NOT NULL,
          sort_order integer NOT NULL DEFAULT 0,
          is_active boolean NOT NULL DEFAULT true,
          created_at timestamp NOT NULL DEFAULT now(),
          updated_at timestamp NOT NULL DEFAULT now()
        );

        CREATE INDEX IF NOT EXISTS categories_sort_idx ON categories (sort_order);

        CREATE TABLE IF NOT EXISTS products (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          category_id uuid NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
          slug text NOT NULL UNIQUE,
          name text NOT NULL,
          description text NOT NULL DEFAULT '',
          ingredients text NOT NULL DEFAULT '',
          price integer NOT NULL,
          image_url text NOT NULL DEFAULT '',
          visual_key text NOT NULL DEFAULT '',
          is_available boolean NOT NULL DEFAULT true,
          is_visible boolean NOT NULL DEFAULT true,
          is_featured boolean NOT NULL DEFAULT false,
          requires_customization boolean NOT NULL DEFAULT false,
          sort_order integer NOT NULL DEFAULT 0,
          created_at timestamp NOT NULL DEFAULT now(),
          updated_at timestamp NOT NULL DEFAULT now()
        );

        CREATE INDEX IF NOT EXISTS products_category_idx ON products (category_id);
        CREATE INDEX IF NOT EXISTS products_sort_idx ON products (sort_order);

        CREATE TABLE IF NOT EXISTS product_images (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
          image_url text NOT NULL,
          is_primary boolean NOT NULL DEFAULT false,
          sort_order integer NOT NULL DEFAULT 0,
          created_at timestamp NOT NULL DEFAULT now()
        );

        CREATE TABLE IF NOT EXISTS product_variants (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
          group_name text NOT NULL DEFAULT 'الحجم',
          name text NOT NULL,
          price_delta integer NOT NULL DEFAULT 0,
          price_override integer,
          is_default boolean NOT NULL DEFAULT false,
          is_required boolean NOT NULL DEFAULT true,
          sort_order integer NOT NULL DEFAULT 0
        );

        CREATE INDEX IF NOT EXISTS variants_product_idx ON product_variants (product_id);

        CREATE TABLE IF NOT EXISTS addons (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          name text NOT NULL,
          price integer NOT NULL DEFAULT 0,
          is_available boolean NOT NULL DEFAULT true,
          sort_order integer NOT NULL DEFAULT 0,
          created_at timestamp NOT NULL DEFAULT now()
        );

        CREATE TABLE IF NOT EXISTS product_addons (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
          addon_id uuid NOT NULL REFERENCES addons(id) ON DELETE CASCADE,
          is_required boolean NOT NULL DEFAULT false,
          max_select integer NOT NULL DEFAULT 5
        );

        CREATE UNIQUE INDEX IF NOT EXISTS product_addons_unique_idx ON product_addons (product_id, addon_id);

        CREATE TABLE IF NOT EXISTS offers (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          title text NOT NULL,
          description text NOT NULL DEFAULT '',
          discount_type text NOT NULL DEFAULT 'percentage',
          discount_value integer NOT NULL DEFAULT 0,
          min_order_amount integer NOT NULL DEFAULT 0,
          applicable_product_ids text NOT NULL DEFAULT '[]',
          starts_at timestamp,
          ends_at timestamp,
          is_active boolean NOT NULL DEFAULT true,
          created_at timestamp NOT NULL DEFAULT now()
        );

        CREATE TABLE IF NOT EXISTS customers (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          name text NOT NULL,
          phone text NOT NULL UNIQUE,
          last_address text NOT NULL DEFAULT '',
          created_at timestamp NOT NULL DEFAULT now(),
          updated_at timestamp NOT NULL DEFAULT now()
        );

        CREATE INDEX IF NOT EXISTS customers_phone_idx ON customers (phone);

        CREATE TABLE IF NOT EXISTS delivery_zones (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          branch_id uuid REFERENCES branches(id) ON DELETE SET NULL,
          name text NOT NULL,
          fee integer NOT NULL DEFAULT 3000,
          estimated_minutes integer NOT NULL DEFAULT 35,
          is_active boolean NOT NULL DEFAULT true,
          sort_order integer NOT NULL DEFAULT 0
        );

        ALTER TABLE delivery_zones
          ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES branches(id) ON DELETE SET NULL;

        CREATE INDEX IF NOT EXISTS delivery_zones_branch_idx
          ON delivery_zones (branch_id, sort_order);

        CREATE TABLE IF NOT EXISTS restaurant_tables (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          table_number text NOT NULL UNIQUE,
          label text NOT NULL DEFAULT '',
          capacity integer NOT NULL DEFAULT 4,
          is_active boolean NOT NULL DEFAULT true
        );

        CREATE TABLE IF NOT EXISTS orders (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          order_number text NOT NULL UNIQUE,
          customer_id uuid REFERENCES customers(id) ON DELETE SET NULL,
          customer_name text NOT NULL,
          customer_phone text NOT NULL,
          fulfillment_type text NOT NULL,
          payment_method text NOT NULL,
          branch_id uuid REFERENCES branches(id) ON DELETE SET NULL,
          branch_name text NOT NULL DEFAULT '',
          delivery_zone_id uuid REFERENCES delivery_zones(id) ON DELETE SET NULL,
          delivery_zone_name text NOT NULL DEFAULT '',
          delivery_address text NOT NULL DEFAULT '',
          nearest_landmark text NOT NULL DEFAULT '',
          delivery_notes text NOT NULL DEFAULT '',
          pickup_time text NOT NULL DEFAULT '',
          table_number text NOT NULL DEFAULT '',
          subtotal integer NOT NULL,
          delivery_fee integer NOT NULL DEFAULT 0,
          discount_amount integer NOT NULL DEFAULT 0,
          total_amount integer NOT NULL,
          applied_offer_title text NOT NULL DEFAULT '',
          status text NOT NULL DEFAULT 'new',
          whatsapp_message text NOT NULL DEFAULT '',
          whatsapp_launched_at timestamp,
          created_at timestamp NOT NULL DEFAULT now(),
          updated_at timestamp NOT NULL DEFAULT now()
        );

        CREATE INDEX IF NOT EXISTS orders_status_idx ON orders (status);
        CREATE INDEX IF NOT EXISTS orders_created_idx ON orders (created_at);

        CREATE TABLE IF NOT EXISTS order_items (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
          product_id uuid REFERENCES products(id) ON DELETE SET NULL,
          product_name text NOT NULL,
          variant_id uuid REFERENCES product_variants(id) ON DELETE SET NULL,
          variant_name text NOT NULL DEFAULT '',
          unit_price integer NOT NULL,
          addons_total integer NOT NULL DEFAULT 0,
          quantity integer NOT NULL,
          line_total integer NOT NULL,
          notes text NOT NULL DEFAULT '',
          created_at timestamp NOT NULL DEFAULT now()
        );

        CREATE INDEX IF NOT EXISTS order_items_order_idx ON order_items (order_id);

        CREATE TABLE IF NOT EXISTS order_item_addons (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          order_item_id uuid NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
          addon_id uuid REFERENCES addons(id) ON DELETE SET NULL,
          addon_name text NOT NULL,
          addon_price integer NOT NULL
        );

        CREATE INDEX IF NOT EXISTS order_item_addons_item_idx ON order_item_addons (order_item_id);
      `);
    } catch (error) {
      schemaReadyPromise = null;
      throw error;
    }
  })();

  return schemaReadyPromise;
}
