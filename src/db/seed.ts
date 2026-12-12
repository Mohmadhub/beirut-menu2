import { and, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  addons,
  branches,
  categories,
  deliveryZones,
  offers,
  productAddons,
  productVariants,
  products,
  restaurantSettings,
  restaurantTables,
  users,
} from './schema.ts';
import { hashPassword } from '../utils/password.ts';
import { ensureSchemaReady } from './bootstrap.ts';
import {
  OFFICIAL_BASRA_BRANCHES,
  OFFICIAL_BASRA_ZONE_SEEDS,
} from '../data/fallbackMenu.ts';

let seedPromise: Promise<void> | null = null;
let adminSeedPromise: Promise<void> | null = null;

export async function ensureDefaultAdminSeeded(): Promise<void> {
  if (adminSeedPromise) {
    return adminSeedPromise;
  }

  adminSeedPromise = (async () => {
    try {
      await ensureSchemaReady();
      const adminUsername = (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
      const adminEmail = (process.env.ADMIN_EMAIL || 'admin@beirut-menu.iq').trim().toLowerCase();
      const configuredPassword = process.env.ADMIN_PASSWORD?.trim();
      const adminPassword = configuredPassword || 'Admin@2026';

      const existing = await db
        .select()
        .from(users)
        .where(or(eq(users.username, adminUsername), eq(users.email, adminEmail)))
        .limit(1);

      if (existing.length === 0) {
        await db
          .insert(users)
          .values({
            username: adminUsername,
            email: adminEmail,
            displayName: 'مدير المطعم',
            passwordHash: hashPassword(adminPassword),
            role: 'ADMIN',
          })
          .onConflictDoNothing();
      } else if (configuredPassword) {
        await db
          .update(users)
          .set({
            username: adminUsername,
            email: adminEmail,
            passwordHash: hashPassword(configuredPassword),
            role: 'ADMIN',
            updatedAt: new Date(),
          })
          .where(eq(users.id, existing[0].id));
      }
    } catch (err) {
      adminSeedPromise = null;
      console.error('Failed to seed default admin user:', err);
      throw err;
    }
  })();

  return adminSeedPromise;
}

export async function ensureSeedData(): Promise<void> {
  if (seedPromise) {
    return seedPromise;
  }

  seedPromise = (async () => {
    try {
      await ensureSchemaReady();
      await ensureDefaultAdminSeeded();
      const existingSettings = await db.select().from(restaurantSettings).limit(1);
      if (existingSettings.length === 0) {
        await db.insert(restaurantSettings).values({
          nameAr: 'مطعم بيروت',
          nameEn: 'Beirut Restaurant',
          logoUrl: '/assets/aistudio/image_96bd9560.png',
          whatsappNumber: '9647806559944',
          isOpen: true,
          openingHours: '10:00 ص – 1:00 ص',
          defaultDeliveryFee: 3000,
          minOrderAmount: 5000,
          deliveryEnabled: true,
          pickupEnabled: true,
          dineInEnabled: true,
          cashOnDeliveryEnabled: true,
          cashOnPickupEnabled: true,
          currency: 'IQD',
        });
      } else if (
        existingSettings[0].whatsappNumber === '9647701234567' ||
        existingSettings[0].whatsappNumber === '9647700000000'
      ) {
        await db
          .update(restaurantSettings)
          .set({ whatsappNumber: '9647806559944', updatedAt: new Date() })
          .where(eq(restaurantSettings.id, existingSettings[0].id));
      }

      // Remove legacy Baghdad placeholder branches if present
      await db
        .delete(branches)
        .where(inArray(branches.name, ['فرع المنصور الرئيسي', 'فرع الكرادة']));

      const existingBranches = await db.select().from(branches);
      if (existingBranches.length === 0) {
        await db
          .insert(branches)
          .values(
            OFFICIAL_BASRA_BRANCHES.map((b) => ({
              id: b.id,
              branchOrder: b.branchOrder,
              name: b.name,
              address: b.address,
              phone: b.phonePrimary,
              phonePrimary: b.phonePrimary,
              phoneSecondary: b.phoneSecondary,
              whatsappNumber: b.whatsappNumber,
              openingHours: b.openingHours,
              isOpen: b.isOpen,
              isActive: b.isActive,
              sortOrder: b.sortOrder,
            }))
          )
          .onConflictDoNothing();
      } else {
        const existingOrders = new Set(existingBranches.map((b) => b.branchOrder));
        for (const official of OFFICIAL_BASRA_BRANCHES) {
          if (!existingOrders.has(official.branchOrder)) {
            await db
              .insert(branches)
              .values({
                id: official.id,
                branchOrder: official.branchOrder,
                name: official.name,
                address: official.address,
                phone: official.phonePrimary,
                phonePrimary: official.phonePrimary,
                phoneSecondary: official.phoneSecondary,
                whatsappNumber: official.whatsappNumber,
                openingHours: official.openingHours,
                isOpen: official.isOpen,
                isActive: official.isActive,
                sortOrder: official.sortOrder,
              })
              .onConflictDoNothing();
          }
        }
      }

      // Purge legacy Baghdad zones or unlinked placeholder zones
      await db
        .delete(deliveryZones)
        .where(
          or(
            inArray(deliveryZones.name, [
              'المنصور',
              'الحارثية',
              'الكرادة',
              'الجادرية',
              'زيونة',
              'الأعظمية',
              'العشار والمركز',
              'الجزائر وبريهة',
            ]),
            isNull(deliveryZones.branchId)
          )
        );

      const currentBranches = await db.select().from(branches);
      const branchIdByOrder = new Map(currentBranches.map((b) => [b.branchOrder, b.id]));
      const existingZones = await db.select().from(deliveryZones);
      const existingZoneKeys = new Set(
        existingZones.map((z) => `${z.branchId || ''}::${z.name}`)
      );

      for (const zoneSeed of OFFICIAL_BASRA_ZONE_SEEDS) {
        const resolvedBranchId = branchIdByOrder.get(zoneSeed.branchOrder);
        if (!resolvedBranchId) continue;
        const key = `${resolvedBranchId}::${zoneSeed.name}`;
        if (!existingZoneKeys.has(key)) {
          await db.insert(deliveryZones).values({
            branchId: resolvedBranchId,
            name: zoneSeed.name,
            fee: zoneSeed.fee,
            estimatedMinutes: zoneSeed.estimatedMinutes,
            isActive: true,
            sortOrder: zoneSeed.sortOrder,
          });
          existingZoneKeys.add(key);
        } else {
          // Ensure sortOrder is aligned cleanly for existing official rows if still default 0
          await db
            .update(deliveryZones)
            .set({ sortOrder: zoneSeed.sortOrder })
            .where(
              and(
                eq(deliveryZones.branchId, resolvedBranchId),
                eq(deliveryZones.name, zoneSeed.name),
                eq(deliveryZones.sortOrder, 0)
              )
            );
        }
      }

      const existingTables = await db.select().from(restaurantTables).limit(1);
      if (existingTables.length === 0) {
        await db.insert(restaurantTables).values(
          Array.from({ length: 8 }, (_, i) => ({
            tableNumber: String(i + 1),
            label: `طاولة رقم ${i + 1}`,
            capacity: i < 4 ? 4 : 6,
            isActive: true,
          }))
        );
      }

      const existingCats = await db.select().from(categories).limit(1);
      if (existingCats.length > 0) {
        return;
      }

      const insertedCategories = await db
        .insert(categories)
        .values([
          { slug: 'charcoal-chicken', name: 'المشاوي عالفحم', sortOrder: 1, isActive: true },
          { slug: 'meals-crispy', name: 'الوجبات والكرسبي', sortOrder: 2, isActive: true },
          { slug: 'sandwiches', name: 'السندويشات', sortOrder: 3, isActive: true },
          { slug: 'rizo', name: 'الريزو', sortOrder: 4, isActive: true },
          { slug: 'burgers', name: 'البرغر', sortOrder: 5, isActive: true },
          { slug: 'sides-sauces', name: 'الإضافات والصوصات', sortOrder: 6, isActive: true },
          { slug: 'drinks', name: 'المشروبات', sortOrder: 7, isActive: true },
        ])
        .returning();

      const catMap = new Map(insertedCategories.map((c) => [c.slug, c.id]));

      const insertedAddons = await db
        .insert(addons)
        .values([
          { name: 'ثومية إضافية', price: 500, isAvailable: true, sortOrder: 1 },
          { name: 'صوص بيروت خاص', price: 500, isAvailable: true, sortOrder: 2 },
          { name: 'صوص جبن شيدر', price: 500, isAvailable: true, sortOrder: 3 },
          { name: 'خبز صاج إضافي', price: 500, isAvailable: true, sortOrder: 4 },
          { name: 'بدون بصل', price: 0, isAvailable: true, sortOrder: 5 },
          { name: 'زيادة جبن', price: 1000, isAvailable: true, sortOrder: 6 },
          { name: 'بطاطا فنگر جانبية', price: 2000, isAvailable: true, sortOrder: 7 },
          { name: 'مشروب غازي بيبسي', price: 500, isAvailable: true, sortOrder: 8 },
        ])
        .returning();

      const addonByName = new Map(insertedAddons.map((a) => [a.name, a.id]));

      const IMG_CHARCOAL = '/src/assets/images/beirut_charcoal_chicken_1796754612022.jpg';
      const IMG_WINGS = '/src/assets/images/beirut_wings_meal_1796754609878.jpg';
      const IMG_SANDWICH = '/src/assets/images/beirut_lebanese_sandwich_1796754610162.jpg';
      const IMG_RIZO = '/src/assets/images/beirut_rizo_bowl_1796754611686.jpg';
      const IMG_BURGER = '/src/assets/images/beirut_chicken_burger_1796754611245.jpg';
      const IMG_MEZZE = '/src/assets/images/beirut_mezze_platter_1796754612192.jpg';

      type SeedProduct = {
        categorySlug: string;
        slug: string;
        name: string;
        description: string;
        ingredients: string;
        price: number;
        imageUrl: string;
        visualKey: string;
        isFeatured?: boolean;
        requiresCustomization?: boolean;
        sortOrder: number;
        variants?: {
          groupName: string;
          name: string;
          priceOverride: number;
          isDefault?: boolean;
        }[];
        addonNames?: string[];
      };

      const menuItems: SeedProduct[] = [
        // 1. المشاوي عالفحم
        {
          categorySlug: 'charcoal-chicken',
          slug: 'half-charcoal-chicken',
          name: 'نص دجاجة مشوية',
          description: 'نصف دجاجة مشوية على الفحم بنكهة مدخنة غنية وتقدم مع الثومية والمخللات.',
          ingredients: 'نصف دجاجة، بهارات لبنانية، ثومية، مخلل، خبز صاج',
          price: 11000,
          imageUrl: '/assets/aistudio/image_2cc6e85f.png',
          visualKey: 'charcoal_chicken',
          isFeatured: true,
          requiresCustomization: true,
          sortOrder: 2,
          variants: [
            { groupName: 'التقديم', name: 'بدون رز', priceOverride: 11000, isDefault: true },
            { groupName: 'التقديم', name: 'مع الرز المبهر', priceOverride: 12000 },
          ],
          addonNames: ['ثومية إضافية', 'صوص بيروت خاص', 'خبز صاج إضافي', 'مشروب غازي بيبسي'],
        },
        {
          categorySlug: 'charcoal-chicken',
          slug: 'half-chicken-breast',
          name: 'نص دجاجة صدر',
          description: 'قطعتا صدر دجاج مشويتان بعناية على الفحم مع الصوصات اللبنانية والمخلل.',
          ingredients: 'صدر دجاج مشوي، ثومية، صوص بيروت، مخلل، خبز عربي',
          price: 12000,
          imageUrl: '/assets/aistudio/image_f5403fc6.png',
          visualKey: 'charcoal_chicken',
          sortOrder: 3,
          addonNames: ['ثومية إضافية', 'صوص بيروت خاص', 'خبز صاج إضافي'],
        },

        // 2. الوجبات والكرسبي
        {
          categorySlug: 'meals-crispy',
          slug: 'wings-meal-5pcs',
          name: 'وجبة اجنحة 5 قطع',
          description: '5 قطع أجنحة دجاج مشوية عالفحم تقدم مع البطاطا المقلية والثومية والصلصة الخاصة.',
          ingredients: '5 قطع أجنحة مشوية، بطاطا فنگر، ثومية، صوص بيروت، مخلل',
          price: 7000,
          imageUrl: '/assets/aistudio/image_b7bedf58.png',
          visualKey: 'wings_meal',
          isFeatured: true,
          sortOrder: 4,
          addonNames: ['ثومية إضافية', 'صوص بيروت خاص', 'مشروب غازي بيبسي'],
        },
        {
          categorySlug: 'meals-crispy',
          slug: 'drumsticks-meal-5pcs',
          name: 'وجبة أفخاذ 5 قطع',
          description: '5 قطع أفخاذ دجاج مشوية متبلة مع بطاطا مقرمشة، مخلل وثومية بيروت.',
          ingredients: '5 قطع أفخاذ دجاج، بطاطا مقلية، ثومية، مخلل، خبز',
          price: 10000,
          imageUrl: '/assets/aistudio/image_5dad4842.png',
          visualKey: 'wings_meal',
          sortOrder: 5,
          addonNames: ['ثومية إضافية', 'صوص بيروت خاص', 'مشروب غازي بيبسي'],
        },
        {
          categorySlug: 'meals-crispy',
          slug: 'crispy-chicken-meal',
          name: 'وجبة كرسبي',
          description: 'شرائح دجاج مقرمشة ذهبية تقدم مع البطاطا المقلية، كولسلو، صوص خاص وخبز بريوش.',
          ingredients: 'صدور دجاج كرسبي، بطاطا مقلية، كولسلو، ثومية، صمون',
          price: 6500,
          imageUrl: '/assets/aistudio/image_8868e3eb.png',
          visualKey: 'crispy_meal',
          requiresCustomization: true,
          sortOrder: 6,
          variants: [
            { groupName: 'الكمية', name: '3 قطع', priceOverride: 6500, isDefault: true },
            { groupName: 'الكمية', name: '5 قطع', priceOverride: 8500 },
            { groupName: 'الكمية', name: '12 قطعة عائلية', priceOverride: 19000 },
          ],
          addonNames: ['صوص جبن شيدر', 'ثومية إضافية', 'صوص بيروت خاص', 'مشروب غازي بيبسي'],
        },

        // 3. السندويشات
        {
          categorySlug: 'sandwiches',
          slug: 'sliced-large-sandwich-meal',
          name: 'ساندويش خبز كبير مقطع',
          description: 'وجبة ساندويش دجاج عالفحم مقطع بالخبز المحمص مع بطاطا مقلية، مخلل، ثومية وبيبسي.',
          ingredients: 'دجاج مشوي، خبز لبناني محمص، بطاطا، ثومية، مخلل، صوص بيروت',
          price: 9500,
          imageUrl: '/assets/aistudio/image_9641e12c.png',
          visualKey: 'lebanese_sandwich',
          isFeatured: true,
          sortOrder: 7,
          addonNames: ['ثومية إضافية', 'صوص جبن شيدر', 'بدون بصل', 'مشروب غازي بيبسي'],
        },
        {
          categorySlug: 'sandwiches',
          slug: 'lebanese-bread-large',
          name: 'ساندويش خبز لبناني كبير',
          description: 'لفافة خبز لبناني كبير محشوة بدجاج مشوي عالفحم مع الثومية والمخللات.',
          ingredients: 'دجاج عالفحم، خبز لبناني كبير، ثومية، مخلل خيار',
          price: 7000,
          imageUrl: '/assets/aistudio/image_0be2af17.png',
          visualKey: 'lebanese_sandwich',
          sortOrder: 8,
          addonNames: ['ثومية إضافية', 'بدون بصل', 'زيادة جبن'],
        },
        {
          categorySlug: 'sandwiches',
          slug: 'lebanese-bread-small',
          name: 'ساندويش خبز لبناني صغير',
          description: 'ساندويش خبز لبناني بحجم مناسب محشو بدجاج الفحم المتبل والثومية الطازجة.',
          ingredients: 'دجاج عالفحم، خبز لبناني، ثومية، مخلل',
          price: 4000,
          imageUrl: '/assets/aistudio/image_9039b9b0.png',
          visualKey: 'lebanese_sandwich',
          sortOrder: 9,
          addonNames: ['ثومية إضافية', 'بدون بصل'],
        },
        {
          categorySlug: 'sandwiches',
          slug: 'brown-diet-sandwich',
          name: 'ساندويش خبز دايت اسمر',
          description: 'اختيار صحي خفيف بخبز الحبوب الكاملة الأسمر مع صدر دجاج مشوي عالفحم.',
          ingredients: 'صدر دجاج مشوي، خبز أسمر دايت، خس، مخلل، صلصة خفيفة',
          price: 4500,
          imageUrl: '/assets/aistudio/image_367b3ed9.png',
          visualKey: 'diet_sandwich',
          sortOrder: 10,
          addonNames: ['بدون بصل', 'ثومية إضافية'],
        },
        {
          categorySlug: 'sandwiches',
          slug: 'charcoal-twister',
          name: 'تويستر عالفحم',
          description: 'خبز تورتيلا محمص بحشوة دجاج الفحم المقرمش مع الجبن والصوص الذهبي.',
          ingredients: 'دجاج عالفحم، خبز تورتيلا، خس، طماطم، صوص شيدر',
          price: 6000,
          imageUrl: '/assets/aistudio/image_0559884c.png',
          visualKey: 'twister',
          sortOrder: 12,
          addonNames: ['صوص جبن شيدر', 'بدون بصل', 'بطاطا فنگر جانبية'],
        },

        // 4. الريزو
        {
          categorySlug: 'rizo',
          slug: 'crispy-chicken-rizo',
          name: 'ريزو دجاج كرسبي',
          description: 'أرز مبهر بالزعفران مع قطع الدجاج المقرمش ومغطى بصوص بيروت البرتقالي المميز.',
          ingredients: 'أرز بسمتي مبهر، قطع دجاج كرسبي، صوص ريزو الخاص',
          price: 4000,
          imageUrl: '/assets/aistudio/image_5c49602f.png',
          visualKey: 'rizo_bowl',
          isFeatured: true,
          requiresCustomization: true,
          sortOrder: 13,
          variants: [
            { groupName: 'الحجم', name: 'صغير', priceOverride: 4000, isDefault: true },
            { groupName: 'الحجم', name: 'كبير', priceOverride: 7000 },
          ],
          addonNames: ['صوص بيروت خاص', 'صوص جبن شيدر', 'زيادة جبن', 'مشروب غازي بيبسي'],
        },
        {
          categorySlug: 'rizo',
          slug: 'charcoal-chicken-rizo',
          name: 'ريزو دجاج عالفحم',
          description: 'أرز شرقي فاخر مع مكعبات دجاج مشوي عالفحم وصوص بيروت الكريمي الغني.',
          ingredients: 'أرز بسمتي مبهر، دجاج مشوي عالفحم، صوص بيروت الخاص',
          price: 4000,
          imageUrl: '/assets/aistudio/image_76be4ec1.png',
          visualKey: 'rizo_bowl',
          requiresCustomization: true,
          sortOrder: 14,
          variants: [
            { groupName: 'الحجم', name: 'صغير', priceOverride: 4000, isDefault: true },
            { groupName: 'الحجم', name: 'كبير', priceOverride: 7000 },
          ],
          addonNames: ['صوص بيروت خاص', 'صوص جبن شيدر', 'مشروب غازي بيبسي'],
        },

        // 5. البرغر
        {
          categorySlug: 'burgers',
          slug: 'chicken-bbq-burger',
          name: 'تشكن باربيكو بركر',
          description: 'قطعة دجاج مقرمشة مع صوص الباربكيو المدخن وجبن الشيدر الذائب وخس طازج.',
          ingredients: 'فيليه دجاج مقرمش، صوص باربكيو، جبن شيدر، خس، طماطم، خبز بريوش',
          price: 6000,
          imageUrl: '/assets/aistudio/image_fe94d670.png',
          visualKey: 'chicken_burger',
          isFeatured: true,
          sortOrder: 15,
          addonNames: ['زيادة جبن', 'بدون بصل', 'بطاطا فنگر جانبية', 'مشروب غازي بيبسي'],
        },
        {
          categorySlug: 'burgers',
          slug: 'chicken-fillet-burger',
          name: 'تشكن فيلية بركر',
          description: 'فيليه صدر دجاج مقرمش ذهبي مع جبنة الشيدر والخس والطماطم في خبز البريوش.',
          ingredients: 'صدر دجاج فيليه مقرمش، جبن شيدر، مايونيز، خس، طماطم، خبز بريوش',
          price: 6000,
          imageUrl: '/assets/aistudio/image_d9667edd.png',
          visualKey: 'chicken_burger',
          sortOrder: 16,
          addonNames: ['زيادة جبن', 'بدون بصل', 'بطاطا فنگر جانبية', 'مشروب غازي بيبسي'],
        },

        // 6. الإضافات والصوصات
        {
          categorySlug: 'sides-sauces',
          slug: 'french-fries',
          name: 'فنگر',
          description: 'بطاطا مقلية ذهبية مقرمشة متبلة ببهارات خفيفة.',
          ingredients: 'بطاطا طازجة مقرمشة، ملح بحري',
          price: 2000,
          imageUrl: '/assets/aistudio/image_4e27d5e4.png',
          visualKey: 'fries',
          sortOrder: 24,
          addonNames: ['صوص جبن شيدر', 'ثومية إضافية'],
        },
        {
          categorySlug: 'sides-sauces',
          slug: 'garlic-toum-sauce',
          name: 'صوص ثومية',
          description: 'كريم ثوم لبناني أصلي محضر يومياً.',
          ingredients: 'ثوم طازج، زيت نباتي، ليمون',
          price: 500,
          imageUrl: '/assets/aistudio/image_e3b8b3df.png',
          visualKey: 'sauce_toum',
          sortOrder: 26,
        },
        {
          categorySlug: 'sides-sauces',
          slug: 'beirut-signature-sauce',
          name: 'صوص بيروت',
          description: 'الصوص البرتقالي الخاص بمطعم بيروت بنكهة متوازنة ولذيذة.',
          ingredients: 'خلطة بيروت السرية',
          price: 500,
          imageUrl: '/assets/aistudio/image_434058c8.png',
          visualKey: 'sauce_beirut',
          sortOrder: 27,
        },
        {
          categorySlug: 'sides-sauces',
          slug: 'cheddar-cheese-sauce',
          name: 'صوص جبن',
          description: 'صلصة جبن شيدر دافئة وكريمية مثالية للبطاطا والكرسبي.',
          ingredients: 'جبن شيدر كريمي',
          price: 500,
          imageUrl: '/assets/aistudio/image_69359007.png',
          visualKey: 'sauce_cheese',
          sortOrder: 28,
        },

        // 8. المشروبات
        {
          categorySlug: 'drinks',
          slug: 'pepsi-drink',
          name: 'ببسي',
          description: 'مشروب بيبسي بارد ومنعش مع وجبتك.',
          ingredients: 'بيبسي بارد 330 مل',
          price: 500,
          imageUrl: '/assets/aistudio/image_24612364.png',
          visualKey: 'soft_drink',
          sortOrder: 29,
        },
        {
          categorySlug: 'drinks',
          slug: 'coca-cola-drink',
          name: 'كاكاكولا',
          description: 'مشروب كوكاكولا بارد ومنعش.',
          ingredients: 'كوكاكولا بارد 330 مل',
          price: 500,
          imageUrl: '/assets/aistudio/image_f11883ef.png',
          visualKey: 'soft_drink',
          sortOrder: 30,
        },
        {
          categorySlug: 'drinks',
          slug: 'laban-drink',
          name: 'لبن',
          description: 'لبن عيران بارد وطازج محضر على الطريقة اللبنانية.',
          ingredients: 'لبن طازج، ماء بارد، رشة نعناع',
          price: 500,
          imageUrl: '/assets/aistudio/image_0000c9d5.png',
          visualKey: 'laban_drink',
          sortOrder: 31,
        },
      ];

      for (const item of menuItems) {
        const categoryId = catMap.get(item.categorySlug);
        if (!categoryId) continue;

        const [insertedProduct] = await db
          .insert(products)
          .values({
            categoryId,
            slug: item.slug,
            name: item.name,
            description: item.description,
            ingredients: item.ingredients,
            price: item.price,
            imageUrl: item.imageUrl,
            visualKey: item.visualKey,
            isAvailable: true,
            isVisible: true,
            isFeatured: Boolean(item.isFeatured),
            requiresCustomization: Boolean(item.requiresCustomization),
            sortOrder: item.sortOrder,
          })
          .returning();

        if (item.variants && item.variants.length > 0) {
          await db.insert(productVariants).values(
            item.variants.map((v, idx) => ({
              productId: insertedProduct.id,
              groupName: v.groupName,
              name: v.name,
              priceDelta: 0,
              priceOverride: v.priceOverride,
              isDefault: Boolean(v.isDefault),
              isRequired: true,
              sortOrder: idx + 1,
            }))
          );
        }

        if (item.addonNames && item.addonNames.length > 0) {
          const links = item.addonNames
            .map((name) => addonByName.get(name))
            .filter((id): id is string => Boolean(id))
            .map((addonId) => ({
              productId: insertedProduct.id,
              addonId,
              isRequired: false,
              maxSelect: 5,
            }));
          if (links.length > 0) {
            await db.insert(productAddons).values(links);
          }
        }
      }

      const existingOffers = await db.select().from(offers).limit(1);
      if (existingOffers.length === 0) {
        await db.insert(offers).values({
          title: 'خصم 10% للطلبات فوق 25,000 د.ع',
          description: 'عرض خاص تلقائي عند تجاوز مجموع الطلب 25,000 دينار عراقي',
          discountType: 'percentage',
          discountValue: 10,
          minOrderAmount: 25000,
          applicableProductIds: '[]',
          isActive: true,
        });
      }

      // Ensure sequence-like order count reference works smoothly
      await db.execute(sql`SELECT 1`);
    } catch (error) {
      seedPromise = null;
      throw error;
    }
  })();

  return seedPromise;
}
