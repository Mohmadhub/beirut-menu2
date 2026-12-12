import { Check, Clock, MapPin, Phone } from 'lucide-react';
import type { BranchDTO } from '../../types/menu';

interface BranchesSectionProps {
  branches: BranchDTO[];
  selectedBranchId: string | null;
  onSelectBranch: (branchId: string) => void;
}

const ORDINAL_LABELS = ['الفرع الأول', 'الفرع الثاني', 'الفرع الثالث', 'الفرع الرابع'];

export function BranchesSection({
  branches,
  selectedBranchId,
  onSelectBranch,
}: BranchesSectionProps) {
  if (!branches || branches.length === 0) return null;

  return (
    <section
      id="basra-branches"
      aria-label="فروع مطعم بيروت في البصرة"
      data-testid="basra-branches-section"
      className="pt-4 scroll-mt-[136px]"
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 pb-1">
        <div>
          <h2 className="text-[18px] sm:text-[20px] font-extrabold text-[#111827]">
            فروع مطعم بيروت — البصرة
          </h2>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            اختر الفرع الأقرب إليك لإرسال الطلب مباشرة أو الاتصال للحجز والاستفسار
          </p>
        </div>
        <span className="text-xs font-bold text-[#6B7280] tabular-nums">
          {branches.length} فروع
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {branches.map((branch, idx) => {
          const isSelected = selectedBranchId === branch.id;
          const ordinal = ORDINAL_LABELS[branch.branchOrder - 1] || `الفرع ${idx + 1}`;
          const primaryPhone = branch.phonePrimary || branch.phone;
          const secondaryPhone = branch.phoneSecondary;

          return (
            <article
              key={branch.id}
              data-testid={`branch-card-${branch.branchOrder || idx + 1}`}
              className={`flex flex-col justify-between rounded-[18px] border bg-white p-4 transition-colors ${
                isSelected
                  ? 'border-[#C9182B] shadow-[0_4px_20px_rgba(201,24,43,0.08)]'
                  : 'border-[#F1F1F1] shadow-[0_4px_20px_rgba(0,0,0,0.03)]'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-[#C9182B]">{ordinal}</p>
                    <h3 className="mt-0.5 text-[15px] font-extrabold text-[#111827]">
                      {branch.name}
                    </h3>
                  </div>

                  <span
                    className={`shrink-0 text-[11px] font-extrabold ${
                      branch.isOpen ? 'text-[#15803D]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {branch.isOpen ? '● مفتوح الآن' : '● مغلق حالياً'}
                  </span>
                </div>

                <div className="flex items-start gap-1.5 text-xs text-[#4B5563]">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C9182B]" aria-hidden="true" />
                  <span>{branch.address}</span>
                </div>

                {branch.openingHours && (
                  <div className="flex items-center gap-1.5 text-xs text-[#6B7280]">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" aria-hidden="true" />
                    <span>{branch.openingHours}</span>
                  </div>
                )}

                {(primaryPhone || secondaryPhone) && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#F1F1F1] pt-2.5">
                    {primaryPhone && (
                      <a
                        href={`tel:${primaryPhone}`}
                        dir="ltr"
                        aria-label={`اتصال بـ ${branch.name} رقم ${primaryPhone}`}
                        className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#111827] hover:text-[#C9182B] tabular-nums transition-colors"
                      >
                        <Phone className="h-3.5 w-3.5 text-[#C9182B]" aria-hidden="true" />
                        <span>{primaryPhone}</span>
                      </a>
                    )}
                    {secondaryPhone && (
                      <a
                        href={`tel:${secondaryPhone}`}
                        dir="ltr"
                        aria-label={`اتصال بـ ${branch.name} رقم بديل ${secondaryPhone}`}
                        className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#374151] hover:text-[#C9182B] tabular-nums transition-colors"
                      >
                        <Phone className="h-3.5 w-3.5 text-[#6B7280]" aria-hidden="true" />
                        <span>{secondaryPhone}</span>
                      </a>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-3.5 pt-1">
                <button
                  type="button"
                  disabled={!branch.isOpen}
                  onClick={() => onSelectBranch(branch.id)}
                  data-testid={`select-branch-btn-${branch.branchOrder || idx + 1}`}
                  className={`flex h-10 w-full items-center justify-center gap-1.5 rounded-[12px] text-xs font-extrabold transition-colors ${
                    !branch.isOpen
                      ? 'cursor-not-allowed bg-[#F3F4F6] text-[#9CA3AF]'
                      : isSelected
                        ? 'bg-[#C9182B] text-white shadow-[0_4px_12px_rgba(201,24,43,0.22)]'
                        : 'border border-[#E5E7EB] bg-[#F9FAFB] text-[#111827] hover:border-[#C9182B] hover:text-[#C9182B]'
                  }`}
                >
                  {!branch.isOpen ? (
                    <span>الفرع مغلق حالياً</span>
                  ) : isSelected ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>الفرع المختار للطلب</span>
                    </>
                  ) : (
                    <span>الطلب من هذا الفرع</span>
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
