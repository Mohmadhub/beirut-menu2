import { useEffect, useRef, type RefObject } from 'react';
import { Utensils } from 'lucide-react';
import { useCartStore } from '../../stores/cartStore';
import { resolveOptimizedImage } from '../../utils/imageOptimization';

interface FlyingItemLayerProps {
  cartIconRef: RefObject<HTMLButtonElement | null>;
}

interface FlyingBadgeProps {
  id: string;
  imageUrl?: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  size: number;
  onComplete: (id: string) => void;
}

function FlyingBadge({
  id,
  imageUrl,
  fromX,
  fromY,
  toX,
  toY,
  size,
  onComplete,
}: FlyingBadgeProps) {
  const elRef = useRef<HTMLDivElement | null>(null);
  const completedRef = useRef(false);

  useEffect(() => {
    const el = elRef.current;
    const finish = () => {
      if (completedRef.current) return;
      completedRef.current = true;
      onComplete(id);
    };

    if (
      !el ||
      typeof el.animate !== 'function' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      const timer = window.setTimeout(finish, 40);
      return () => window.clearTimeout(timer);
    }

    const startX = fromX - size / 2;
    const startY = fromY - size / 2;
    const endX = toX - size / 2;
    const endY = toY - size / 2;
    const midX = (startX + endX) / 2;
    const arcPeakY = Math.min(startY, endY) - 80;

    const anim = el.animate(
      [
        {
          transform: `translate3d(${startX}px, ${startY}px, 0) scale(1)`,
          opacity: 1,
        },
        {
          transform: `translate3d(${midX}px, ${arcPeakY}px, 0) scale(1.06)`,
          opacity: 1,
          offset: 0.45,
        },
        {
          transform: `translate3d(${endX}px, ${endY}px, 0) scale(0.35)`,
          opacity: 0,
        },
      ],
      {
        duration: 480,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards',
      }
    );

    anim.onfinish = finish;
    anim.oncancel = finish;
    const fallbackTimer = window.setTimeout(finish, 540);
    return () => {
      window.clearTimeout(fallbackTimer);
      anim.cancel();
    };
  }, [id, fromX, fromY, toX, toY, size, onComplete]);

  const optimized = resolveOptimizedImage(imageUrl, 'dish');

  return (
    <div
      ref={elRef}
      style={{
        width: size,
        height: size,
        transform: `translate3d(${fromX - size / 2}px, ${fromY - size / 2}px, 0)`,
      }}
      className="fixed top-0 left-0 will-change-transform rounded-full overflow-hidden border-2 border-[#C9182B] bg-white shadow-lg"
    >
      {optimized.src ? (
        <img
          src={optimized.src}
          srcSet={optimized.srcSet}
          sizes={`${size}px`}
          alt=""
          decoding="async"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-[#F9FAFB] text-[#C9182B]">
          <Utensils className="h-5 w-5" />
        </div>
      )}
    </div>
  );
}

export function FlyingItemLayer({ cartIconRef }: FlyingItemLayerProps) {
  const flyingTasks = useCartStore((s) => s.flyingTasks);
  const completeFlyTask = useCartStore((s) => s.completeFlyTask);

  if (flyingTasks.length === 0) return null;

  const targetRect = cartIconRef.current?.getBoundingClientRect();
  const toX = targetRect ? targetRect.left + targetRect.width / 2 : 48;
  const toY = targetRect ? targetRect.top + targetRect.height / 2 : 32;

  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden="true">
      {flyingTasks.map((task) => (
        <FlyingBadge
          key={task.id}
          id={task.id}
          imageUrl={task.imageUrl}
          fromX={task.fromX}
          fromY={task.fromY}
          toX={toX}
          toY={toY}
          size={task.size}
          onComplete={completeFlyTask}
        />
      ))}
    </div>
  );
}
