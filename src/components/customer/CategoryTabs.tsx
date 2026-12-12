import { memo, useEffect, useRef } from 'react';
import type { CategoryDTO } from '../../types/menu';
import { computeHorizontalPillScrollLeft } from '../../utils/scrollSpy';

interface CategoryTabsProps {
  categories: CategoryDTO[];
  activeId: string;
  hasBestSellers?: boolean;
  onSelect: (categoryId: string) => void;
}

export const CategoryTabs = memo(function CategoryTabs({
  categories,
  activeId,
  hasBestSellers = true,
  onSelect,
}: CategoryTabsProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    const btn = buttonRefs.current[activeId];
    const container = containerRef.current;
    if (!btn || !container) return;

    const containerRect = container.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    const targetLeft = computeHorizontalPillScrollLeft({
      containerScrollLeft: container.scrollLeft,
      containerLeft: containerRect.left,
      containerWidth: containerRect.width,
      containerScrollWidth: container.scrollWidth,
      pillLeft: btnRect.left,
      pillWidth: btnRect.width,
    });

    if (targetLeft === null) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    container.scrollTo({
      left: targetLeft,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  }, [activeId]);

  const tabs = [
    ...(hasBestSellers ? [{ id: 'best-sellers', name: 'الأكثر مبيعاً' }] : []),
    ...categories.map((c) => ({ id: c.id, name: c.name })),
  ];

  return (
    <nav
      aria-label="تصنيفات الطعام"
      className="sticky top-16 z-20 border-b border-[#F1F1F1] bg-white/95 backdrop-blur-md"
    >
      <div
        ref={containerRef}
        className="mx-auto flex max-w-6xl items-center gap-1.5 overflow-x-auto overscroll-x-contain px-4 py-2.5 no-scrollbar"
      >
        {tabs.map((tab) => {
          const isActive = activeId === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                buttonRefs.current[tab.id] = el;
              }}
              type="button"
              onClick={() => onSelect(tab.id)}
              aria-pressed={isActive}
              className={`relative shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-[13px] font-bold transition-colors duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9182B] ${
                isActive
                  ? 'bg-[#C9182B] text-white shadow-[0_4px_12px_rgba(201,24,43,0.22)]'
                  : 'text-[#4B5563] hover:text-[#111827] hover:bg-[#F9FAFB]'
              }`}
            >
              {tab.name}
            </button>
          );
        })}
      </div>
    </nav>
  );
});
