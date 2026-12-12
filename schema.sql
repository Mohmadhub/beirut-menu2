-- =====================================================================
-- Beirut Restaurant (Basra) - Branches Schema & Seed for Supabase
-- Run this script directly in Supabase SQL Editor.
-- Safe to run on both a fresh database and an existing database.
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Create branches table if it does not exist
CREATE TABLE IF NOT EXISTS public.branches (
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

-- 2. Upgrade existing branches table safely (idempotent)
ALTER TABLE public.branches ADD COLUMN IF NOT EXISTS branch_order integer NOT NULL DEFAULT 1;
ALTER TABLE public.branches ADD COLUMN IF NOT EXISTS phone_primary text NOT NULL DEFAULT '';
ALTER TABLE public.branches ADD COLUMN IF NOT EXISTS phone_secondary text NOT NULL DEFAULT '';
ALTER TABLE public.branches ADD COLUMN IF NOT EXISTS whatsapp_number text NOT NULL DEFAULT '';
ALTER TABLE public.branches ADD COLUMN IF NOT EXISTS opening_hours text NOT NULL DEFAULT '10:00 ص – 1:00 ص';
ALTER TABLE public.branches ADD COLUMN IF NOT EXISTS is_open boolean NOT NULL DEFAULT true;

-- Remove old placeholder seed branches (only legacy Baghdad defaults)
DELETE FROM public.branches
WHERE name IN ('فرع المنصور الرئيسي', 'فرع الكرادة');

-- Backfill unique branch_order for any existing branches before creating unique index
WITH ordered AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY branch_order, sort_order, created_at, id) AS rn
  FROM public.branches
)
UPDATE public.branches b
SET branch_order = o.rn
FROM ordered o
WHERE b.id = o.id AND b.branch_order IS DISTINCT FROM o.rn;

-- Replace legacy non-unique or conflicting rows only if branch_order duplicates exist
CREATE UNIQUE INDEX IF NOT EXISTS branches_branch_order_uidx
  ON public.branches (branch_order);

CREATE INDEX IF NOT EXISTS branches_active_order_idx
  ON public.branches (is_active, branch_order, sort_order);

-- 3. Insert / Upsert Official 4 Basra Branches
-- Iraqi mobile numbers converted to international format 964... (without leading 0) for wa.me links
INSERT INTO public.branches (
  id,
  branch_order,
  name,
  address,
  phone,
  phone_primary,
  phone_secondary,
  whatsapp_number,
  opening_hours,
  is_open,
  is_active,
  sort_order
)
VALUES
  (
    '11111111-1111-4111-8111-111111111101',
    1,
    'فرع العباسية',
    'البصرة - العباسية - شارع سيد حامد',
    '07806559944',
    '07806559944',
    '07740211177',
    '9647806559944',
    '10:00 ص – 1:00 ص',
    true,
    true,
    1
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    2,
    'فرع الجنينة',
    'البصرة - الجنينة - شارع البهو',
    '07716100088',
    '07716100088',
    '07869000892',
    '9647716100088',
    '10:00 ص – 1:00 ص',
    true,
    true,
    2
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    3,
    'فرع الزبير',
    'البصرة - الزبير - سوق سوادي',
    '07837777715',
    '07837777715',
    '07737777715',
    '9647837777715',
    '10:00 ص – 1:00 ص',
    true,
    true,
    3
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    4,
    'فرع أبو الخصيب',
    'البصرة - أبو الخصيب - مهيجران',
    '07741690690',
    '07741690690',
    '07890003886',
    '9647741690690',
    '10:00 ص – 1:00 ص',
    true,
    true,
    4
  )
ON CONFLICT (branch_order) DO UPDATE SET
  name = EXCLUDED.name,
  address = EXCLUDED.address,
  phone = EXCLUDED.phone,
  phone_primary = EXCLUDED.phone_primary,
  phone_secondary = EXCLUDED.phone_secondary,
  whatsapp_number = EXCLUDED.whatsapp_number,
  opening_hours = EXCLUDED.opening_hours,
  is_open = EXCLUDED.is_open,
  is_active = EXCLUDED.is_active,
  sort_order = EXCLUDED.sort_order;

-- 4. Update restaurant default WhatsApp number to primary Basra branch
UPDATE public.restaurant_settings
SET whatsapp_number = '9647806559944'
WHERE whatsapp_number = '9647701234567' OR whatsapp_number = '9647700000000';

-- 5. Create / Upgrade delivery_zones table linked to branches
CREATE TABLE IF NOT EXISTS public.delivery_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  name text NOT NULL,
  fee integer NOT NULL DEFAULT 3000,
  estimated_minutes integer NOT NULL DEFAULT 35,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0
);

ALTER TABLE public.delivery_zones
  ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS delivery_zones_branch_idx
  ON public.delivery_zones (branch_id, sort_order);

-- Remove legacy Baghdad zones and unlinked placeholder zones
DELETE FROM public.delivery_zones
WHERE name IN (
  'المنصور', 'الحارثية', 'الكرادة', 'الجادرية', 'زيونة', 'الأعظمية',
  'العشار والمركز', 'الجزائر وبريهة'
) OR branch_id IS NULL;

-- Deduplicate any repeated (branch_id, name) rows before creating unique index
DELETE FROM public.delivery_zones a
USING public.delivery_zones b
WHERE a.id < b.id
  AND a.branch_id = b.branch_id
  AND a.name = b.name;

CREATE UNIQUE INDEX IF NOT EXISTS delivery_zones_branch_name_uidx
  ON public.delivery_zones (branch_id, name);

-- 6. Insert / Upsert 12 Basra Delivery Zones (3 zones per branch) linked to branch_id
INSERT INTO public.delivery_zones (
  branch_id,
  name,
  fee,
  estimated_minutes,
  is_active,
  sort_order
)
SELECT
  b.id,
  z.name,
  z.fee,
  z.estimated_minutes,
  true,
  z.sort_order
FROM (
  VALUES
    -- الفرع الأول: العباسية - شارع سيد حامد
    (1, 'العباسية', 2000, 20, 1),
    (1, 'العشار', 3000, 30, 2),
    (1, 'الطويسة', 3000, 30, 3),
    -- الفرع الثاني: الجنينة - شارع البهو
    (2, 'الجنينة', 2000, 20, 4),
    (2, 'البراضعية', 3000, 30, 5),
    (2, 'الجزائر', 3000, 30, 6),
    -- الفرع الثالث: الزبير - سوق سوادي
    (3, 'الزبير', 2000, 25, 7),
    (3, 'البرجسية', 3500, 35, 8),
    (3, 'الشعيبة', 3500, 35, 9),
    -- الفرع الرابع: أبو الخصيب - مهيجران
    (4, 'أبو الخصيب', 2000, 25, 10),
    (4, 'مهيجران', 2500, 30, 11),
    (4, 'حمدان', 3500, 35, 12)
) AS z(branch_order, name, fee, estimated_minutes, sort_order)
JOIN public.branches b ON b.branch_order = z.branch_order
ON CONFLICT (branch_id, name) DO UPDATE SET
  fee = EXCLUDED.fee,
  estimated_minutes = EXCLUDED.estimated_minutes,
  is_active = EXCLUDED.is_active,
  sort_order = EXCLUDED.sort_order;
