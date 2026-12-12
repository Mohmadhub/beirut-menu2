export function ProductSkeletonGrid() {
  return (
    <div
      className="mx-auto max-w-4xl px-4 py-6"
      aria-label="جاري تحميل المنيو"
    >
      <div className="flex flex-col divide-y divide-[#F1F1F1] rounded-[18px] border border-[#F1F1F1] bg-white px-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="flex items-stretch justify-between gap-4 py-4">
            <div className="flex flex-1 flex-col justify-between">
              <div>
                <div className="h-4 w-2/5 rounded-md animate-shimmer" />
                <div className="mt-2 h-3 w-4/5 rounded-md animate-shimmer" />
                <div className="mt-1.5 h-3 w-3/5 rounded-md animate-shimmer" />
              </div>
              <div className="mt-4 flex items-center justify-between">
                <div className="h-4 w-16 rounded-md animate-shimmer" />
                <div className="h-9 w-20 rounded-full animate-shimmer" />
              </div>
            </div>
            <div className="w-28 aspect-[3/4] sm:w-[132px] shrink-0 rounded-[16px] animate-shimmer" />
          </div>
        ))}
      </div>
    </div>
  );
}
