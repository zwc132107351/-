import { ListFilter, MapPin, ArrowUpDown } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { AccommodationCard } from "./AccommodationCard";
import { sortAccommodations } from "@/utils/geo";
import type { SortBy } from "@/types";

const SORT_OPTIONS: { value: SortBy; label: string }[] = [
  { value: "rating", label: "评分" },
  { value: "price", label: "价格" },
];

export function ResultList() {
  const { accommodations, sortBy, setSortBy, selectedId, setSelectedId, searching, places } =
    useAppStore();

  const sorted = sortAccommodations(accommodations, sortBy);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-ink-200/60 pb-3">
        <h2 className="flex items-center gap-2 font-display text-lg font-600 text-moss-700">
          <ListFilter className="h-4 w-4" />
          住宿结果
          {accommodations.length > 0 && (
            <span className="rounded-full bg-moss-100 px-2 py-0.5 text-xs font-500 text-moss-700">
              {accommodations.length}
            </span>
          )}
        </h2>

        {accommodations.length > 0 && (
          <div className="flex items-center gap-1">
            <ArrowUpDown className="h-3 w-3 shrink-0 text-ink-500" />
            <div className="scroll-thin flex gap-0.5 overflow-x-auto rounded-lg bg-ink-100 p-0.5">
              {SORT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setSortBy(opt.value)}
                  className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-500 transition-colors ${
                    sortBy === opt.value
                      ? "bg-white text-amber-600 shadow-sm"
                      : "text-ink-600 hover:text-ink-800"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="scroll-thin mt-3 flex-1 overflow-y-auto pr-1">
        {searching ? (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="rounded-xl border border-ink-200 bg-ink-50 p-3">
                <div className="flex gap-2.5">
                  <div className="skeleton h-6 w-6 rounded" />
                  <div className="flex-1 space-y-1.5">
                    <div className="skeleton h-3.5 w-3/4 rounded" />
                    <div className="skeleton h-3 w-1/2 rounded" />
                  </div>
                </div>
                <div className="skeleton mt-2.5 h-8 w-full rounded-lg" />
              </div>
            ))}
          </div>
        ) : accommodations.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <MapPin className="h-10 w-10 text-ink-300" />
            <p className="mt-3 text-sm font-500 text-ink-600">
              {places.length < 2
                ? "先添加至少 2 个地点"
                : "点击「搜索周边住宿」查看结果"}
            </p>
            <p className="mt-1 text-xs text-ink-500">
              结果将按通勤时间排序
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {sorted.map((acc) => (
              <AccommodationCard
                key={acc.id}
                accommodation={acc}
                isSelected={acc.id === selectedId}
                onSelect={() => setSelectedId(acc.id === selectedId ? null : acc.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
