import { Clock } from 'lucide-react';
import type { RestaurantLiveStatus } from '../../utils/restaurantHours';

interface RestaurantStatusBadgeProps {
  status: RestaurantLiveStatus;
}

export function RestaurantStatusBadge({ status }: RestaurantStatusBadgeProps) {
  const { isOpen, statusLabelAr, hoursLabelAr, hoursLabelEn, closedHintAr } = status;

  return (
    <div className="mx-auto max-w-6xl px-4 pt-3 pb-0.5">
      <div
        role="status"
        aria-live="polite"
        data-testid="restaurant-status-badge"
        data-status={isOpen ? 'open' : 'closed'}
        title={hoursLabelEn}
        className={`inline-flex w-full sm:w-auto items-center justify-between gap-2.5 rounded-full border px-3.5 py-2 text-xs shadow-2xs transition-colors ${
          isOpen
            ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D]'
            : 'border-[#FECACA] bg-[#FEF2F2] text-[#7F1D1D]'
        }`}
      >
        <div className="flex items-center gap-2 shrink-0">
          <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
            {isOpen && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#22C55E] opacity-75 motion-reduce:animate-none" />
            )}
            <span
              className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                isOpen ? 'bg-[#16A34A]' : 'bg-[#DC2626]'
              }`}
            />
          </span>
          <span
            className={`font-extrabold ${isOpen ? 'text-[#15803D]' : 'text-[#B91C1C]'}`}
          >
            {statusLabelAr}
          </span>
        </div>

        <span
          aria-hidden="true"
          className={`h-3.5 w-px shrink-0 ${isOpen ? 'bg-[#BBF7D0]' : 'bg-[#FECACA]'}`}
        />

        {isOpen ? (
          <div className="flex min-w-0 items-center gap-1.5 font-bold text-[#14532D]">
            <Clock className="h-3.5 w-3.5 shrink-0 text-[#15803D]" aria-hidden="true" />
            <span className="truncate tabular-nums">أوقات العمل: {hoursLabelAr}</span>
          </div>
        ) : (
          <div className="flex min-w-0 items-center gap-1.5 font-bold text-[#7F1D1D]">
            <Clock className="h-3.5 w-3.5 shrink-0 text-[#DC2626]" aria-hidden="true" />
            <span className="truncate">{closedHintAr}</span>
            <span className="hidden sm:inline text-[#991B1B]/80 tabular-nums">
              ({hoursLabelAr})
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
