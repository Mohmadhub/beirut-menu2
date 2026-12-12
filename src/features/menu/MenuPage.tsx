import { useEffect, useMemo, useState } from 'react';
import { MapPin, SearchX, Tag } from 'lucide-react';
import type { MenuResponseDTO, ProductDTO } from '../../types/menu';
import { OFFICIAL_BASRA_BRANCHES } from '../../data/fallbackMenu';
import { useCartStore } from '../../stores/cartStore';
import { SearchBar } from '../../components/customer/SearchBar';
import { CategoryTabs } from '../../components/customer/CategoryTabs';
import { BestSellersSection } from '../../components/customer/BestSellersSection';
import { BranchesSection } from '../../components/customer/BranchesSection';
import { ProductCard } from '../../components/customer/ProductCard';
import { ProductSkeletonGrid } from '../../components/customer/ProductSkeleton';
import { RestaurantStatusBadge } from '../../components/customer/RestaurantStatusBadge';
import { resolveTopBestSellers } from '../../utils/bestSellers';
import { shouldUsePriorityImage } from '../../utils/imageOptimization';
import { useRestaurantStatus } from '../../hooks/useRestaurantStatus';
import {
  measureStickyBarsHeight,
  SECTION_SCROLL_GAP,
  useScrollSpy,
} from '../../hooks/useScrollSpy';

interface MenuPageProps {
  data: MenuResponseDTO | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpenProduct: (product: ProductDTO) => void;
}

export function MenuPage({
  data,
  loading,
  error,
  onRetry,
  onOpenProduct,
}: MenuPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategoryId, setActiveCategoryId] = useState<string>('');
  const liveStatus = useRestaurantStatus({ adminIsOpen: data?.settings?.isOpen });
  const selectedBranchId = useCartStore((s) => s.selectedBranchId);
  const setSelectedBranchId = useCartStore((s) => s.setSelectedBranchId);

  const categories = data?.categories ?? [];
  const products = data?.products ?? [];
  const offers = data?.offers ?? [];
  const branches =
    data?.branches && data.branches.length > 0 ? data.branches : OFFICIAL_BASRA_BRANCHES;

  const activeBranch = useMemo(
    () =>
      branches.find((b) => b.id === selectedBranchId) ||
      branches.find((b) => b.isOpen) ||
      branches[0] ||
      null,
    [branches, selectedBranchId]
  );

  useEffect(() => {
    if (!selectedBranchId && activeBranch) {
      setSelectedBranchId(activeBranch.id);
    }
  }, [selectedBranchId, activeBranch, setSelectedBranchId]);

  const categoryNameMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredProducts = useMemo(() => {
    if (!normalizedQuery) return products;
    return products.filter((p) => {
      const catName = categoryNameMap.get(p.categoryId) || '';
      return (
        p.name.toLowerCase().includes(normalizedQuery) ||
        p.description.toLowerCase().includes(normalizedQuery) ||
        p.ingredients.toLowerCase().includes(normalizedQuery) ||
        catName.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [products, normalizedQuery, categoryNameMap]);

  const topBestSellers = useMemo(
    () => (normalizedQuery ? [] : resolveTopBestSellers(products, 3)),
    [products, normalizedQuery]
  );

  const sections = useMemo(() => {
    return categories
      .map((cat) => ({
        category: cat,
        items: filteredProducts.filter((p) => p.categoryId === cat.id),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [categories, filteredProducts]);

  const sectionIds = useMemo(
    () => [
      ...(topBestSellers.length > 0 ? ['best-sellers'] : []),
      ...sections.map((s) => s.category.id),
    ],
    [topBestSellers.length, sections]
  );

  const resolvedActiveCategoryId =
    activeCategoryId && sectionIds.includes(activeCategoryId)
      ? activeCategoryId
      : sectionIds[0] ?? '';

  const { lockProgrammaticScroll } = useScrollSpy({
    sectionIds,
    enabled: !loading && normalizedQuery.length === 0 && sections.length > 0,
    onActiveChange: setActiveCategoryId,
  });

  const handleSelectCategory = (id: string) => {
    setActiveCategoryId(id);

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const behavior: ScrollBehavior = prefersReducedMotion ? 'auto' : 'smooth';

    const el = document.querySelector(`[data-category-section="${id}"]`);
    if (el) {
      const stickyOffset = measureStickyBarsHeight() + SECTION_SCROLL_GAP;
      const targetTop = Math.max(
        0,
        el.getBoundingClientRect().top + window.scrollY - stickyOffset
      );
      lockProgrammaticScroll(targetTop);
      window.scrollTo({ top: targetTop, behavior });
    } else {
      lockProgrammaticScroll();
    }
  };

  if (loading && !data) {
    return (
      <main className="min-h-[70vh] bg-white">
        <SearchBar value={searchQuery} onChange={setSearchQuery} />
        <ProductSkeletonGrid />
      </main>
    );
  }

  if (error && !data) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
        <p className="text-base font-bold text-[#111827]">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-[12px] bg-[#C9182B] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#A91020] transition-colors"
        >
          إعادة المحاولة
        </button>
      </main>
    );
  }

  const activeOffer = offers.find((o) => o.isActive);

  return (
    <main className="min-h-screen bg-white pb-28 md:pb-16">
      <RestaurantStatusBadge status={liveStatus} />
      <SearchBar value={searchQuery} onChange={setSearchQuery} />

      {activeOffer && (
        <div className="mx-auto max-w-6xl px-4 pb-2">
          <div className="flex items-center gap-2 rounded-[12px] border border-[#F1F1F1] bg-[#F9FAFB] px-3.5 py-2 text-xs text-[#374151]">
            <Tag className="h-3.5 w-3.5 shrink-0 text-[#C9182B]" aria-hidden="true" />
            <span className="font-bold text-[#111827]">{activeOffer.title}</span>
            {activeOffer.description && (
              <>
                <span aria-hidden="true" className="text-gray-300">·</span>
                <span className="truncate text-[#6B7280]">{activeOffer.description}</span>
              </>
            )}
          </div>
        </div>
      )}

      <CategoryTabs
        categories={categories}
        activeId={resolvedActiveCategoryId}
        hasBestSellers={topBestSellers.length > 0}
        onSelect={handleSelectCategory}
      />

      {sections.length === 0 ? (
        <div className="mx-auto flex max-w-md flex-col items-center justify-center px-4 py-16 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F9FAFB] text-[#9CA3AF]">
            <SearchX className="h-8 w-8" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-base font-bold text-[#111827]">
            لم نعثر على أطباق مطابقة لبحثك
          </h2>
          <p className="mt-1 text-xs text-[#6B7280]">
            جرب البحث بكلمة أخرى أو استعرض جميع أصناف مطعم بيروت.
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="mt-5 rounded-[12px] bg-[#C9182B] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#A91020] transition-colors"
          >
            عرض جميع الأطباق
          </button>
        </div>
      ) : (
        <div className="mx-auto max-w-4xl space-y-8 px-4 pt-4">
          {branches.length > 0 && (
            <div
              data-testid="menu-branch-switcher"
              className="rounded-[16px] border border-[#F1F1F1] bg-[#F9FAFB] p-3 sm:px-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#111827]">
                  <MapPin className="h-3.5 w-3.5 text-[#C9182B]" aria-hidden="true" />
                  <span>اختر فرع الطلب (البصرة):</span>
                  {activeBranch && (
                    <span className="text-[#C9182B]">{activeBranch.name}</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    document
                      .getElementById('basra-branches')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="text-[11px] font-bold text-[#C9182B] hover:underline"
                >
                  عرض العناوين وأرقام الاتصال
                </button>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                {branches.map((branch) => {
                  const isSelected = activeBranch?.id === branch.id;
                  return (
                    <button
                      key={branch.id}
                      type="button"
                      disabled={!branch.isOpen}
                      onClick={() => setSelectedBranchId(branch.id)}
                      className={`shrink-0 rounded-[10px] border px-3 py-1.5 text-xs font-bold transition-colors ${
                        !branch.isOpen
                          ? 'cursor-not-allowed border-[#E5E7EB] bg-white/60 text-[#9CA3AF]'
                          : isSelected
                            ? 'border-[#C9182B] bg-[#C9182B] text-white'
                            : 'border-[#E5E7EB] bg-white text-[#374151] hover:border-[#C9182B] hover:text-[#111827]'
                      }`}
                    >
                      {branch.name}
                      {!branch.isOpen ? ' (مغلق)' : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {topBestSellers.length > 0 && (
            <BestSellersSection items={topBestSellers} onOpenDetail={onOpenProduct} />
          )}

          {sections.map(({ category, items }, sectionIndex) => (
            <section
              key={category.id}
              data-category-section={category.id}
              className="scroll-mt-[136px]"
            >
              <div className="mb-3 flex items-baseline justify-between pb-1">
                <h2 className="text-[18px] sm:text-[20px] font-extrabold text-[#111827]">
                  {category.name}
                </h2>
                <span className="text-xs text-[#6B7280] tabular-nums">
                  {items.length} صنف
                </span>
              </div>

              <div className="flex flex-col divide-y divide-[#F1F1F1] rounded-[18px] border border-[#F1F1F1] bg-white px-3.5 sm:px-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
                {items.map((product, itemIndex) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    priority={shouldUsePriorityImage({
                      sectionIndex,
                      index: itemIndex,
                      hasBestSellersSection: topBestSellers.length > 0,
                    })}
                    onOpenDetail={onOpenProduct}
                  />
                ))}
              </div>
            </section>
          ))}

          <BranchesSection
            branches={branches}
            selectedBranchId={activeBranch?.id ?? null}
            onSelectBranch={(branchId) => setSelectedBranchId(branchId)}
          />
        </div>
      )}
    </main>
  );
}
