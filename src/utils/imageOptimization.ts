export interface OptimizedImageResult {
  src: string;
  srcSet?: string;
  sizes?: string;
  fallbackSrc: string;
}

export interface ImageLoadingAttributes {
  loading: 'eager' | 'lazy';
  decoding: 'async';
  fetchPriority: 'high' | 'low';
}

const LOCAL_ASSET_PATTERN = /^\/(?:assets\/aistudio|src\/assets\/images)\/([^/?#]+)\.(?:png|jpe?g|webp)$/i;

export function resolveOptimizedImage(
  imageUrl?: string,
  variant: 'dish' | 'logo' = 'dish',
  customSizes?: string
): OptimizedImageResult {
  const trimmed = (imageUrl || '').trim();
  if (!trimmed) {
    return { src: '', fallbackSrc: '' };
  }

  const match = trimmed.match(LOCAL_ASSET_PATTERN);
  if (!match) {
    return {
      src: trimmed,
      fallbackSrc: trimmed,
    };
  }

  const baseName = match[1];
  if (variant === 'logo') {
    const src96 = `/assets/optimized/${baseName}-96w.webp`;
    const src192 = `/assets/optimized/${baseName}-192w.webp`;
    return {
      src: src96,
      srcSet: `${src96} 96w, ${src192} 192w`,
      sizes: customSizes || '40px',
      fallbackSrc: trimmed,
    };
  }

  const src280 = `/assets/optimized/${baseName}-280w.webp`;
  const src480 = `/assets/optimized/${baseName}-480w.webp`;
  return {
    src: src480,
    srcSet: `${src280} 280w, ${src480} 480w`,
    sizes: customSizes || '(max-width: 640px) 150px, 200px',
    fallbackSrc: trimmed,
  };
}

export function resolveImageLoadingProps(priority: boolean): ImageLoadingAttributes {
  return {
    loading: priority ? 'eager' : 'lazy',
    decoding: 'async',
    fetchPriority: priority ? 'high' : 'low',
  };
}

export function shouldUsePriorityImage(options: {
  isBestSeller?: boolean;
  index: number;
  hasBestSellersSection?: boolean;
  sectionIndex?: number;
}): boolean {
  if (options.isBestSeller) {
    return options.index < 3;
  }
  const sectionIdx = options.sectionIndex ?? 0;
  if (sectionIdx > 0) return false;
  // When Best Sellers is shown above on mobile (390x844), only the first category card may be near the fold.
  const maxPriorityInFirstSection = options.hasBestSellersSection ? 1 : 3;
  return options.index < maxPriorityInFirstSection;
}
