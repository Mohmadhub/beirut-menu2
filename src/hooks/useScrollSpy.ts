import { useCallback, useEffect, useRef } from 'react';
import { resolveActiveSectionId } from '../utils/scrollSpy';

export const DEFAULT_STICKY_BARS_HEIGHT = 122;
export const SECTION_SCROLL_GAP = 14;

export function measureStickyBarsHeight(): number {
  if (typeof document === 'undefined') return DEFAULT_STICKY_BARS_HEIGHT;
  const header = document.querySelector('header');
  const nav = document.querySelector('nav[aria-label="تصنيفات الطعام"]');
  const headerHeight = header ? header.getBoundingClientRect().height : 64;
  const navHeight = nav ? nav.getBoundingClientRect().height : 58;
  const total = Math.round(headerHeight + navHeight);
  return total > 0 ? total : DEFAULT_STICKY_BARS_HEIGHT;
}

interface UseScrollSpyOptions {
  sectionIds: string[];
  enabled: boolean;
  onActiveChange: (id: string) => void;
}

export function useScrollSpy({ sectionIds, enabled, onActiveChange }: UseScrollSpyOptions) {
  const isProgrammaticRef = useRef(false);
  const settleTimerRef = useRef<number | null>(null);
  const maxFallbackTimerRef = useRef<number | null>(null);
  const scrollEndHandlerRef = useRef<((e: Event) => void) | null>(null);
  const scrollActivityHandlerRef = useRef<(() => void) | null>(null);
  const rafIdRef = useRef<number | null>(null);

  const cleanupProgrammaticLock = useCallback(() => {
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (maxFallbackTimerRef.current !== null) {
      window.clearTimeout(maxFallbackTimerRef.current);
      maxFallbackTimerRef.current = null;
    }
    if (scrollEndHandlerRef.current) {
      window.removeEventListener('scrollend', scrollEndHandlerRef.current);
      scrollEndHandlerRef.current = null;
    }
    if (scrollActivityHandlerRef.current) {
      window.removeEventListener('scroll', scrollActivityHandlerRef.current);
      scrollActivityHandlerRef.current = null;
    }
  }, []);

  const releaseLock = useCallback(() => {
    cleanupProgrammaticLock();
    isProgrammaticRef.current = false;
  }, [cleanupProgrammaticLock]);

  const lockProgrammaticScroll = useCallback(
    (targetY?: number) => {
      cleanupProgrammaticLock();
      isProgrammaticRef.current = true;

      const startY = window.scrollY;
      const expectedTargetY = typeof targetY === 'number' ? targetY : startY;
      let hasProgressed = false;

      const scheduleSettle = (delayMs: number) => {
        if (settleTimerRef.current !== null) {
          window.clearTimeout(settleTimerRef.current);
        }
        settleTimerRef.current = window.setTimeout(releaseLock, delayMs);
      };

      const onScrollEnd = (e: Event) => {
        if (
          e.target !== document &&
          e.target !== window &&
          e.target !== document.documentElement
        ) {
          return;
        }
        const currentY = window.scrollY;
        const reachedTarget = Math.abs(currentY - expectedTargetY) <= 10;
        const movedMeaningfully = hasProgressed && Math.abs(currentY - startY) > 12;

        // Ignore spurious scrollend events flushed before the new smooth scroll moves
        if (!reachedTarget && !movedMeaningfully) {
          return;
        }
        releaseLock();
      };

      const onScrollTick = () => {
        if (Math.abs(window.scrollY - startY) > 12) {
          hasProgressed = true;
        }
        scheduleSettle(180);
      };

      scrollEndHandlerRef.current = onScrollEnd;
      scrollActivityHandlerRef.current = onScrollTick;

      window.addEventListener('scrollend', onScrollEnd);
      window.addEventListener('scroll', onScrollTick, { passive: true });

      // Fallback if target is already in place or browser omits scrollend
      scheduleSettle(Math.abs(expectedTargetY - startY) <= 10 ? 220 : 450);
      maxFallbackTimerRef.current = window.setTimeout(releaseLock, 2000);
    },
    [cleanupProgrammaticLock, releaseLock]
  );

  const sectionIdsKey = sectionIds.join(',');

  useEffect(() => {
    if (!enabled || sectionIds.length === 0) return;

    const evaluateActiveSection = () => {
      rafIdRef.current = null;
      if (isProgrammaticRef.current) return;

      const sections = sectionIds
        .map((id) => {
          const el = document.querySelector(`[data-category-section="${id}"]`);
          if (!el) return null;
          return {
            id,
            top: el.getBoundingClientRect().top,
          };
        })
        .filter((item): item is { id: string; top: number } => item !== null);

      if (sections.length === 0) return;

      const stickyOffset = measureStickyBarsHeight();
      const nextId = resolveActiveSectionId({
        sections,
        scrollY: window.scrollY,
        viewportHeight: window.innerHeight,
        scrollHeight: document.documentElement.scrollHeight,
        stickyOffset,
      });

      onActiveChange(nextId);
    };

    const scheduleEvaluation = () => {
      if (isProgrammaticRef.current) return;
      if (rafIdRef.current !== null) return;
      rafIdRef.current = window.requestAnimationFrame(evaluateActiveSection);
    };

    window.addEventListener('scroll', scheduleEvaluation, { passive: true });
    window.addEventListener('resize', scheduleEvaluation, { passive: true });

    return () => {
      window.removeEventListener('scroll', scheduleEvaluation);
      window.removeEventListener('resize', scheduleEvaluation);
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      cleanupProgrammaticLock();
    };
  }, [sectionIdsKey, enabled, onActiveChange, cleanupProgrammaticLock]);

  return { lockProgrammaticScroll };
}
