import { useState, useRef, useEffect } from "react";
import { Hotel, Home, Building2, Star, Search, Car, Bus, Footprints, ChevronDown, Check } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import type { AccommodationType, CenterMode } from "@/types";
import { typeLabel } from "@/utils/amap";

const TYPE_OPTIONS: { value: AccommodationType; icon: typeof Hotel }[] = [
  { value: "hotel", icon: Hotel },
  { value: "bnb", icon: Home },
  { value: "community", icon: Building2 },
];

const CENTER_OPTIONS: { value: CenterMode; label: string; icon: typeof Car; desc: string }[] = [
  { value: "driving", label: "驾车居中", icon: Car, desc: "到各地点行驶距离最均衡" },
  { value: "transit", label: "公交居中", icon: Bus, desc: "到各地点闲时时间最均衡" },
  { value: "walking", label: "步行居中", icon: Footprints, desc: "到各地点步行距离最均衡" },
];

// Popover 触发器 + 下拉浮层
function PopoverFilter({
  label,
  summary,
  active,
  children,
  open,
  onToggle,
  align = "left",
}: {
  label: string;
  summary: string;
  active: boolean;
  children: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  align?: "left" | "right";
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onToggle();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open, onToggle]);

  return (
    <div ref={ref} className="relative flex-1">
      <button
        onClick={onToggle}
        className={`flex w-full items-center justify-between gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-500 transition-all ${
          active
            ? "border-moss-500 bg-moss-50 text-moss-700"
            : "border-ink-200 bg-ink-50 text-ink-600"
        }`}
      >
        <span className="flex min-w-0 items-center gap-1">
          <span className="shrink-0 text-ink-500">{label}</span>
          <span className="truncate font-600 text-amber-600">{summary}</span>
        </span>
        <ChevronDown className={`h-3 w-3 shrink-0 text-ink-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className={`absolute top-full z-30 mt-1 w-60 rounded-lg border border-ink-200 bg-white p-2 shadow-cardHover animate-fadeInUp ${align === "right" ? "right-0" : "left-0"}`}>
          {children}
        </div>
      )}
    </div>
  );
}

export function FilterPanel({ onSearch }: { onSearch: () => void }) {
  const { filters, toggleType, setFilters, places, centroid, searching, commuting, centerMode, setCenterMode } = useAppStore();
  const canSearch = places.length >= 2 && centroid !== null && filters.types.length > 0 && !searching && !commuting;

  const [openKey, setOpenKey] = useState<string | null>(null);
  const toggle = (key: string) => setOpenKey((k) => (k === key ? null : key));

  const centerSummary = CENTER_OPTIONS.find((o) => o.value === centerMode)?.label ?? "驾车";
  const typeSummary = filters.types.length === 0 ? "未选" : filters.types.length === 3 ? "全部" : filters.types.map(typeLabel).join("/");
  const priceSummary = filters.priceRange[1] < 3000 ? `≤¥${filters.priceRange[1]}` : "不限";
  const ratingSummary = filters.ratingRange[0] > 0 || filters.ratingRange[1] < 5
    ? `${filters.ratingRange[0]}-${filters.ratingRange[1]}分`
    : "不限";

  return (
    <div className="flex flex-col gap-2">
      {/* 第一行：居中方式 + 住宿类型 */}
      <div className="flex gap-1.5">
        <PopoverFilter
          label="居中"
          summary={centerSummary}
          active={true}
          open={openKey === "center"}
          onToggle={() => toggle("center")}
        >
          <div className="flex flex-col gap-1">
            {CENTER_OPTIONS.map(({ value, label, icon: Icon, desc }) => {
              const active = centerMode === value;
              return (
                <button
                  key={value}
                  onClick={() => { setCenterMode(value); setOpenKey(null); }}
                  className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors ${
                    active ? "bg-moss-50 text-moss-700" : "hover:bg-ink-100 text-ink-700"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <div className="flex-1">
                    <div className="font-600">{label}</div>
                    <div className="text-[10px] text-ink-500">{desc}</div>
                  </div>
                  {active && <Check className="h-3 w-3 text-moss-600" />}
                </button>
              );
            })}
          </div>
        </PopoverFilter>

        <PopoverFilter
          label="类型"
          summary={typeSummary}
          active={filters.types.length > 0 && filters.types.length < 3}
          open={openKey === "type"}
          onToggle={() => toggle("type")}
        >
          <div className="flex flex-col gap-1">
            {TYPE_OPTIONS.map(({ value, icon: Icon }) => {
              const active = filters.types.includes(value);
              return (
                <button
                  key={value}
                  onClick={() => toggleType(value)}
                  className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors ${
                    active ? "bg-amber-50 text-amber-700" : "hover:bg-ink-100 text-ink-700"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="flex-1 font-600">{typeLabel(value)}</span>
                  {active && <Check className="h-3 w-3 text-amber-600" />}
                </button>
              );
            })}
          </div>
        </PopoverFilter>
      </div>

      {/* 第二行：价格 + 评分 + 搜索按钮 */}
      <div className="flex gap-1.5">
        <PopoverFilter
          label="价格"
          summary={priceSummary}
          active={filters.priceRange[1] < 3000}
          open={openKey === "price"}
          onToggle={() => toggle("price")}
        >
          <div>
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="text-ink-500">¥0</span>
              <span className="font-600 text-amber-600">
                {filters.priceRange[1] < 3000 ? `≤¥${filters.priceRange[1]}` : "不限"}
              </span>
              <span className="text-ink-500">¥3000</span>
            </div>
            <input
              type="range"
              min={0}
              max={3000}
              step={100}
              value={filters.priceRange[1]}
              onChange={(e) =>
                setFilters({ priceRange: [0, Number(e.target.value)] })
              }
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-ink-200 accent-amber-500"
            />
          </div>
        </PopoverFilter>

        <PopoverFilter
          label="评分"
          summary={ratingSummary}
          active={filters.ratingRange[0] > 0 || filters.ratingRange[1] < 5}
          open={openKey === "rating"}
          onToggle={() => toggle("rating")}
        >
          <div>
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="text-ink-500">0 分</span>
              <span className="flex items-center gap-1 font-600 text-amber-600">
                <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                {filters.ratingRange[0]}-{filters.ratingRange[1]} 分
              </span>
              <span className="text-ink-500">5 分</span>
            </div>
            <div className="relative h-5">
              {/* 底部灰色轨道 */}
              <div className="absolute top-1/2 h-1.5 w-full -translate-y-1/2 rounded-full bg-ink-200" />
              {/* 选中范围琥珀色轨道 */}
              <div
                className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-amber-500"
                style={{
                  left: `${(filters.ratingRange[0] / 5) * 100}%`,
                  right: `${100 - (filters.ratingRange[1] / 5) * 100}%`,
                }}
              />
              {/* 最小值滑块（透明轨道，只显示 thumb） */}
              <input
                type="range"
                min={0}
                max={5}
                step={0.5}
                value={filters.ratingRange[0]}
                onChange={(e) =>
                  setFilters({
                    ratingRange: [
                      Math.min(Number(e.target.value), filters.ratingRange[1] - 0.5),
                      filters.ratingRange[1],
                    ],
                  })
                }
                className="pointer-events-none absolute left-0 top-0 h-5 w-full appearance-none bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-amber-500 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-sm [&::-webkit-slider-thumb]:cursor-pointer"
              />
              {/* 最大值滑块 */}
              <input
                type="range"
                min={0}
                max={5}
                step={0.5}
                value={filters.ratingRange[1]}
                onChange={(e) =>
                  setFilters({
                    ratingRange: [
                      filters.ratingRange[0],
                      Math.max(Number(e.target.value), filters.ratingRange[0] + 0.5),
                    ],
                  })
                }
                className="pointer-events-none absolute left-0 top-0 h-5 w-full appearance-none bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-amber-500 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-sm [&::-webkit-slider-thumb]:cursor-pointer"
              />
            </div>
          </div>
        </PopoverFilter>

        {/* 搜索按钮 */}
        <button
          onClick={onSearch}
          disabled={!canSearch}
          className="flex shrink-0 items-center justify-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-600 text-white shadow-card transition-all hover:bg-amber-600 hover:shadow-cardHover disabled:cursor-not-allowed disabled:bg-ink-300 disabled:shadow-none"
        >
          {searching || commuting ? (
            <>
              <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              {searching ? "搜索" : "通勤"}
            </>
          ) : (
            <>
              <Search className="h-3.5 w-3.5" />
              搜索
            </>
          )}
        </button>
      </div>

      {!canSearch && places.length < 2 && (
        <p className="text-center text-[10px] text-ink-500">
          添加至少 2 个地点后可搜索
        </p>
      )}
    </div>
  );
}
