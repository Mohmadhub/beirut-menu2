import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { Check, ChevronDown, Clock, MapPin } from 'lucide-react';
import type { DeliveryZoneDTO } from '../../types/menu';
import { formatIQD } from '../../utils/pricing';

export interface DeliveryZoneDropdownProps {
  id?: string;
  zones: DeliveryZoneDTO[];
  value?: string | null;
  onChange: (zoneId: string) => void;
  branchName?: string | null;
  error?: string | null;
}

export function DeliveryZoneDropdown({
  id = 'deliveryZoneId',
  zones,
  value,
  onChange,
  branchName,
  error,
}: DeliveryZoneDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const listboxId = useId();

  const selectedIndex = zones.findIndex((z) => z.id === value);
  const selectedZone = selectedIndex >= 0 ? zones[selectedIndex] : zones[0] ?? null;

  // Keep highlighted index aligned with selected zone when closed or when zones change
  useEffect(() => {
    setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);
  }, [selectedIndex, zones]);

  // Close when clicking or touching outside
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerOutside = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerOutside);
    return () => {
      document.removeEventListener('pointerdown', handlePointerOutside);
    };
  }, [isOpen]);

  // Scroll keyboard-highlighted option into view smoothly
  useEffect(() => {
    if (!isOpen) return;
    const activeEl = optionRefs.current[highlightedIndex];
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [isOpen, highlightedIndex]);

  const selectZoneAt = (index: number) => {
    const chosen = zones[index];
    if (!chosen) return;
    onChange(chosen.id);
    setHighlightedIndex(index);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const openMenu = () => {
    if (zones.length === 0) return;
    setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);
    setIsOpen(true);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (zones.length === 0) return;

    switch (event.key) {
      case 'ArrowDown': {
        event.preventDefault();
        if (!isOpen) {
          openMenu();
        } else {
          setHighlightedIndex((prev) => (prev + 1) % zones.length);
        }
        break;
      }
      case 'ArrowUp': {
        event.preventDefault();
        if (!isOpen) {
          openMenu();
        } else {
          setHighlightedIndex((prev) => (prev - 1 + zones.length) % zones.length);
        }
        break;
      }
      case 'Home': {
        if (isOpen) {
          event.preventDefault();
          setHighlightedIndex(0);
        }
        break;
      }
      case 'End': {
        if (isOpen) {
          event.preventDefault();
          setHighlightedIndex(zones.length - 1);
        }
        break;
      }
      case 'Enter':
      case ' ': {
        if (!isOpen) {
          // Allow native button click on Enter/Space when focused on trigger, or handle explicitly
          if (document.activeElement === triggerRef.current) {
            event.preventDefault();
            openMenu();
          }
        } else {
          event.preventDefault();
          selectZoneAt(highlightedIndex);
        }
        break;
      }
      case 'Escape': {
        if (isOpen) {
          event.preventDefault();
          setIsOpen(false);
          triggerRef.current?.focus();
        }
        break;
      }
      case 'Tab': {
        if (isOpen) {
          setIsOpen(false);
        }
        break;
      }
    }
  };

  const activeOptionId =
    isOpen && zones[highlightedIndex]
      ? `${listboxId}-opt-${zones[highlightedIndex].id}`
      : undefined;

  return (
    <div
      ref={containerRef}
      onKeyDown={handleKeyDown}
      className="relative w-full"
    >
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-activedescendant={activeOptionId}
        aria-label={
          branchName ? `اختيار المنطقة ضمن نطاق ${branchName}` : 'اختيار المنطقة'
        }
        data-testid="delivery-zone-dropdown-trigger"
        disabled={zones.length === 0}
        onClick={() => (isOpen ? setIsOpen(false) : openMenu())}
        className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-[12px] border px-3.5 py-2.5 text-right transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9182B]/25 ${
          zones.length === 0
            ? 'cursor-not-allowed border-[#F1F1F1] bg-[#F9FAFB] text-[#9CA3AF]'
            : isOpen
              ? 'border-[#C9182B] bg-white ring-2 ring-[#C9182B]/15 shadow-[0_6px_18px_rgba(201,24,43,0.08)]'
              : error
                ? 'border-[#B91C1C] bg-white hover:border-[#C9182B]'
                : 'border-[#E5E7EB] bg-[#F9FAFB] hover:border-[#C9182B]/45 hover:bg-white'
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] transition-colors ${
              isOpen
                ? 'bg-[#C9182B] text-white'
                : 'bg-[#C9182B]/10 text-[#C9182B]'
            }`}
            aria-hidden="true"
          >
            <MapPin className="h-4 w-4" />
          </span>

          {selectedZone ? (
            <div className="min-w-0 flex-1">
              <div className="flex flex-col items-start gap-0.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-2 leading-snug">
                <span className="max-w-full truncate text-sm font-extrabold text-[#111827]">
                  {selectedZone.name}
                </span>
                <span className="hidden text-[#D1D5DB] sm:inline" aria-hidden="true">
                  —
                </span>
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  <span className="text-xs font-bold text-[#C9182B] tabular-nums">
                    رسوم التوصيل {formatIQD(selectedZone.fee)}
                  </span>
                  {selectedZone.estimatedMinutes > 0 && (
                    <span className="text-xs font-medium text-[#6B7280] tabular-nums">
                      (حوالي {selectedZone.estimatedMinutes} دقيقة)
                    </span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <span className="text-sm font-medium text-[#6B7280]">
              لا توجد مناطق توصيل متاحة لهذا الفرع
            </span>
          )}
        </div>

        <ChevronDown
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 text-[#4B5563] transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-[#C9182B]' : ''
          }`}
        />
      </button>

      {isOpen && zones.length > 0 && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="قائمة مناطق التوصيل"
          data-testid="delivery-zone-listbox"
          className="absolute right-0 left-0 top-full z-40 mt-1.5 max-h-72 overflow-y-auto overscroll-contain rounded-[14px] border border-[#E5E7EB] bg-white p-1.5 shadow-[0_14px_34px_rgba(17,24,39,0.12)]"
        >
          {zones.map((zone, idx) => {
            const isSelected = selectedZone?.id === zone.id;
            const isHighlighted = highlightedIndex === idx;

            return (
              <button
                key={zone.id}
                ref={(el) => {
                  optionRefs.current[idx] = el;
                }}
                id={`${listboxId}-opt-${zone.id}`}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-testid={`delivery-zone-option-${zone.name}`}
                onMouseEnter={() => setHighlightedIndex(idx)}
                onClick={() => selectZoneAt(idx)}
                className={`group flex min-h-[48px] w-full items-center justify-between gap-3 rounded-[10px] px-3 py-2.5 text-right transition-colors duration-100 focus:outline-none ${
                  isSelected
                    ? isHighlighted
                      ? 'bg-[#C9182B]/[0.11] text-[#111827]'
                      : 'bg-[#C9182B]/[0.07] text-[#111827]'
                    : isHighlighted
                      ? 'bg-[#111827]/[0.04] text-[#111827]'
                      : 'bg-transparent text-[#111827] hover:bg-[#111827]/[0.04]'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                      isSelected
                        ? 'border-[#C9182B] bg-[#C9182B] text-white'
                        : 'border-[#D1D5DB] bg-white text-transparent group-hover:border-[#C9182B]/50'
                    }`}
                    aria-hidden="true"
                  >
                    <Check className="h-3 w-3 stroke-[2.75]" />
                  </span>

                  <div className="flex min-w-0 flex-1 flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                    <span
                      className={`max-w-full truncate text-right text-sm leading-snug ${
                        isSelected
                          ? 'font-extrabold text-[#C9182B]'
                          : 'font-bold text-[#111827]'
                      }`}
                    >
                      {zone.name}
                    </span>

                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tabular-nums">
                      <span
                        className={`font-extrabold ${
                          isSelected ? 'text-[#C9182B]' : 'text-[#111827]'
                        }`}
                      >
                        رسوم التوصيل {formatIQD(zone.fee)}
                      </span>
                      {zone.estimatedMinutes > 0 && (
                        <>
                          <span className="text-[#D1D5DB]" aria-hidden="true">
                            ·
                          </span>
                          <span className="inline-flex items-center gap-1 font-medium text-[#6B7280]">
                            <Clock className="h-3.5 w-3.5 text-[#9CA3AF]" aria-hidden="true" />
                            <span>حوالي {zone.estimatedMinutes} دقيقة</span>
                          </span>
                        </>
                      )}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
