import { Search, X } from 'lucide-react';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
}

export function SearchBar({ value, onChange }: SearchBarProps) {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-3 pb-2">
      <div className="relative flex items-center">
        <label htmlFor="menu-search" className="sr-only">
          ابحث في منيو مطعم بيروت
        </label>
        <Search
          className="pointer-events-none absolute right-3.5 h-4 w-4 text-[#9CA3AF]"
          aria-hidden="true"
        />
        <input
          id="menu-search"
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="ابحث عن طبق، تصنيف، أو مكونات..."
          className="h-11 w-full rounded-[14px] border border-[#F1F1F1] bg-[#F9FAFB] pr-10 pl-10 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#C9182B] focus:bg-white focus:outline-none transition-colors"
        />
        {value.trim().length > 0 && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="مسح البحث"
            className="absolute left-2 flex h-8 w-8 items-center justify-center rounded-full text-[#6B7280] hover:bg-white hover:text-[#111827] transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
