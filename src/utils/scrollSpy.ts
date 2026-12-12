export interface SectionPosition {
  id: string;
  top: number;
}

export interface ResolveActiveSectionInput {
  sections: SectionPosition[];
  scrollY: number;
  viewportHeight: number;
  scrollHeight: number;
  stickyOffset: number;
  topThreshold?: number;
  triggerBuffer?: number;
}

/**
 * Computes the single active category section ID during manual or settled scrolling
 * based on the exact combined height of the sticky header and sticky category bar.
 */
export function resolveActiveSectionId({
  sections,
  scrollY,
  viewportHeight,
  scrollHeight,
  stickyOffset,
  topThreshold = 40,
  triggerBuffer = 28,
}: ResolveActiveSectionInput): string {
  if (sections.length === 0) return '';

  const triggerLine = stickyOffset + triggerBuffer;

  if (scrollY < topThreshold || sections[0].top > triggerLine) {
    return sections[0].id;
  }

  let activeId = sections[0].id;
  for (const section of sections) {
    if (section.top <= triggerLine) {
      activeId = section.id;
    }
  }

  const atBottom =
    scrollHeight > viewportHeight &&
    scrollY + viewportHeight >= scrollHeight - 4;
  const lastSection = sections[sections.length - 1];
  if (atBottom && lastSection && lastSection.top < viewportHeight * 0.55) {
    activeId = lastSection.id;
  }

  return activeId;
}

export interface HorizontalPillScrollParams {
  containerScrollLeft: number;
  containerLeft: number;
  containerWidth: number;
  containerScrollWidth: number;
  pillLeft: number;
  pillWidth: number;
}

/**
 * Computes the target horizontal scrollLeft for centering an active pill inside
 * its overflow-x container without touching vertical window scrolling.
 * Works identically in RTL and LTR layouts using viewport pixel deltas.
 */
export function computeHorizontalPillScrollLeft({
  containerScrollLeft,
  containerLeft,
  containerWidth,
  containerScrollWidth,
  pillLeft,
  pillWidth,
}: HorizontalPillScrollParams): number | null {
  if (containerScrollWidth <= containerWidth + 1) {
    return null;
  }

  const containerCenter = containerLeft + containerWidth / 2;
  const pillCenter = pillLeft + pillWidth / 2;
  const deltaX = pillCenter - containerCenter;

  if (Math.abs(deltaX) < 1) {
    return null;
  }

  return containerScrollLeft + deltaX;
}
