import { useEffect, useRef, useState } from 'react';
import {
  Utensils,
  Flame,
  Sandwich,
  Soup,
  CupSoda,
  Salad,
  Sparkles,
} from 'lucide-react';
import {
  resolveImageLoadingProps,
  resolveOptimizedImage,
} from '../../utils/imageOptimization';

interface DishMediaProps {
  imageUrl?: string;
  visualKey?: string;
  name: string;
  className?: string;
  aspectClassName?: string;
  sizes?: string;
  width?: number;
  height?: number;
  priority?: boolean;
  enableHoverZoom?: boolean;
  showFallbackLabel?: boolean;
}

function getVisualIcon(visualKey?: string) {
  switch (visualKey) {
    case 'charcoal_chicken':
    case 'wings_meal':
      return Flame;
    case 'crispy_meal':
    case 'fries':
      return Utensils;
    case 'lebanese_sandwich':
    case 'diet_sandwich':
    case 'kaaka_beirut':
    case 'twister':
      return Sandwich;
    case 'rizo_bowl':
    case 'rice':
    case 'hummus':
    case 'mutabbal':
    case 'jajik':
    case 'sauce_toum':
    case 'sauce_beirut':
    case 'sauce_cheese':
      return Soup;
    case 'caesar_salad':
    case 'mezze_platter':
      return Salad;
    case 'soft_drink':
    case 'laban_drink':
      return CupSoda;
    default:
      return Sparkles;
  }
}

export function DishMedia({
  imageUrl,
  visualKey,
  name,
  className = '',
  aspectClassName = 'aspect-[3/4]',
  sizes,
  width = 360,
  height = 480,
  priority = false,
  enableHoverZoom = true,
  showFallbackLabel = true,
}: DishMediaProps) {
  const optimized = resolveOptimizedImage(imageUrl, 'dish', sizes);
  const [useFallbackSrc, setUseFallbackSrc] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(priority);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const activeSrc = useFallbackSrc ? optimized.fallbackSrc : optimized.src;
  const activeSrcSet = useFallbackSrc ? undefined : optimized.srcSet;
  const activeSizes = useFallbackSrc ? undefined : optimized.sizes;
  const showRealImage = Boolean(activeSrc && !imgFailed);
  const Icon = getVisualIcon(visualKey);
  const loadingAttrs = resolveImageLoadingProps(priority);

  useEffect(() => {
    setUseFallbackSrc(false);
    setImgFailed(false);
    setImgLoaded(priority || Boolean(imgRef.current?.complete && imgRef.current.naturalWidth > 0));
  }, [imageUrl, priority]);

  return (
    <div
      className={`relative ${aspectClassName} w-full overflow-hidden rounded-[12px] bg-[#F3F4F6] border border-[#F1F1F1] ${className}`}
    >
      {showRealImage ? (
        <img
          ref={imgRef}
          key={activeSrc}
          src={activeSrc}
          srcSet={activeSrcSet}
          sizes={activeSizes}
          alt={name}
          width={width}
          height={height}
          loading={loadingAttrs.loading}
          decoding={loadingAttrs.decoding}
          fetchPriority={loadingAttrs.fetchPriority}
          referrerPolicy="no-referrer"
          onLoad={() => setImgLoaded(true)}
          onError={() => {
            if (!useFallbackSrc && optimized.fallbackSrc && optimized.fallbackSrc !== optimized.src) {
              setUseFallbackSrc(true);
              return;
            }
            setImgFailed(true);
          }}
          className={`h-full w-full object-cover object-center ${
            imgLoaded ? 'opacity-100' : 'opacity-0'
          } transition-opacity duration-200 ${
            enableHoverZoom
              ? 'md:transition-[transform,opacity] md:duration-300 md:ease-out md:group-hover:scale-105'
              : ''
          }`}
        />
      ) : (
        <div
          className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#F9FAFB] to-[#F3F4F6] p-3 text-center ${
            enableHoverZoom
              ? 'transition-transform duration-300 ease-out md:group-hover:scale-105'
              : ''
          }`}
          aria-label={name}
        >
          <div className={`${showFallbackLabel ? 'mb-2' : ''} flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-sm border border-[#F1F1F1] text-[#C9182B]`}>
            <Icon className="h-6 w-6 stroke-[1.75]" aria-hidden="true" />
          </div>
          {showFallbackLabel && (
            <span className="line-clamp-2 text-[11px] font-bold text-[#374151] leading-snug">
              {name}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
