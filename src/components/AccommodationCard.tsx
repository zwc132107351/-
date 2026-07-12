import { Star, MapPin, Navigation, Ruler, Car, Bus, Footprints, ChevronRight } from "lucide-react";
import type { Accommodation } from "@/types";
import { typeIcon, typeLabel } from "@/utils/amap";
import { formatDistance } from "@/utils/geo";
import { formatCommuteTime } from "@/utils/commute";
import { useAppStore } from "@/store/useAppStore";

interface Props {
  accommodation: Accommodation;
  isSelected: boolean;
  onSelect: () => void;
}

export function AccommodationCard({ accommodation: acc, isSelected, onSelect }: Props) {
  const places = useAppStore((s) => s.places);
  const setRouteDetail = useAppStore((s) => s.setRouteDetail);

  const maxDistance = acc.distances.reduce((m, d) => Math.max(m, d.distance), 0);
  const avgDistance =
    acc.distances.length > 0
      ? acc.distances.reduce((s, d) => s + d.distance, 0) / acc.distances.length
      : 0;

  // 通勤路线是否已计算（有数据则可点击查看路线）
  const commuteReady = acc.drivingRoutes !== undefined || acc.transitRoutes !== undefined || acc.walkingRoutes !== undefined;

  // 点击某个地点的通勤时间，打开路线详情
  const handleRouteClick = (e: React.MouseEvent, placeIdx: number, mode: "driving" | "transit" | "walking") => {
    e.stopPropagation();
    setRouteDetail({ accId: acc.id, placeIdx, mode });
  };

  return (
    <button
      onClick={onSelect}
      className={`w-full rounded-xl border p-3 text-left transition-all animate-fadeInUp ${
        isSelected
          ? "border-amber-400 bg-amber-50 shadow-glow"
          : "border-ink-200 bg-ink-50 hover:border-amber-300 hover:bg-white hover:shadow-card"
      }`}
    >
      <div className="flex items-start gap-2.5">
        <span className="text-xl leading-none">{typeIcon(acc.type)}</span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-600 text-ink-900">{acc.name}</h3>
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-ink-600">
            <span className="rounded bg-ink-200/60 px-1.5 py-0.5 font-500">
              {typeLabel(acc.type)}
            </span>
            {acc.rating !== undefined && acc.rating > 0 && (
              <span className="flex items-center gap-0.5 text-amber-600">
                <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                <span className="font-600">{acc.rating.toFixed(1)}</span>
              </span>
            )}
            {acc.price !== undefined && acc.price > 0 && (
              <span className="text-ink-700">¥{acc.price}</span>
            )}
          </div>
        </div>
      </div>

      {acc.address && (
        <div className="mt-2 flex items-start gap-1 text-xs text-ink-600">
          <MapPin className="mt-0.5 h-3 w-3 shrink-0" />
          <span className="truncate">{acc.address}</span>
        </div>
      )}

      <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-xs">
        <div className="rounded-lg bg-ink-100 px-2 py-1.5">
          <div className="flex items-center gap-1 text-ink-500">
            <Navigation className="h-2.5 w-2.5" />
            距中心
          </div>
          <div className="mt-0.5 font-600 text-moss-700">
            {formatDistance(acc.distanceToCentroid)}
          </div>
        </div>
        <div className="rounded-lg bg-ink-100 px-2 py-1.5">
          <div className="flex items-center gap-1 text-ink-500">
            <Ruler className="h-2.5 w-2.5" />
            平均
          </div>
          <div className="mt-0.5 font-600 text-ink-800">
            {formatDistance(avgDistance)}
          </div>
        </div>
        <div className="rounded-lg bg-ink-100 px-2 py-1.5">
          <div className="flex items-center gap-1 text-ink-500">
            <Ruler className="h-2.5 w-2.5" />
            最远
          </div>
          <div className="mt-0.5 font-600 text-amber-600">
            {formatDistance(maxDistance)}
          </div>
        </div>
      </div>

      {/* 到各地点的通勤时间列表（始终展示驾车+公交+步行三列） */}
      <div className="mt-2.5 space-y-1">
        <div className="flex items-center justify-between px-1">
          <span className="text-[10px] font-500 text-ink-500">到各地点通勤</span>
          <span className="text-[10px] text-ink-400">
            {commuteReady ? "点击查看路线 →" : "计算中..."}
          </span>
        </div>
        {acc.distances.map((d, idx) => {
          const place = places.find((p) => p.id === d.placeId);
          const drivingRoute = acc.drivingRoutes?.[idx];
          const transitRoute = acc.transitRoutes?.[idx];
          const walkingRoute = acc.walkingRoutes?.[idx];
          const drivingValid = drivingRoute && drivingRoute.time > 0;
          const transitValid = transitRoute && transitRoute.time > 0;
          const walkingValid = walkingRoute && walkingRoute.time > 0;
          return (
            <div
              key={d.placeId}
              className="flex items-center gap-1.5 rounded-lg bg-white px-2 py-1.5"
            >
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-moss-700 text-[9px] font-600 text-ink-50">
                {idx + 1}
              </span>
              <span className="min-w-0 flex-1 truncate text-[11px] text-ink-700">
                {place?.name ?? d.placeName}
              </span>
              {/* 驾车时间（始终展示，无数据显示 -） */}
              {drivingValid ? (
                <button
                  onClick={(e) => handleRouteClick(e, idx, "driving")}
                  className="flex items-center gap-0.5 rounded bg-moss-50 px-1.5 py-0.5 text-[10px] font-600 text-moss-700 transition-colors hover:bg-moss-100"
                >
                  <Car className="h-2.5 w-2.5" />
                  {formatCommuteTime(drivingRoute!.time)}
                  <ChevronRight className="h-2 w-2" />
                </button>
              ) : (
                <span className="flex items-center gap-0.5 rounded bg-ink-100 px-1.5 py-0.5 text-[10px] font-500 text-ink-400">
                  <Car className="h-2.5 w-2.5" />
                  -
                </span>
              )}
              {/* 公交时间（始终展示，无数据显示 -） */}
              {transitValid ? (
                <button
                  onClick={(e) => handleRouteClick(e, idx, "transit")}
                  className="flex items-center gap-0.5 rounded bg-moss-50 px-1.5 py-0.5 text-[10px] font-600 text-moss-700 transition-colors hover:bg-moss-100"
                >
                  <Bus className="h-2.5 w-2.5" />
                  {formatCommuteTime(transitRoute!.time)}
                  <ChevronRight className="h-2 w-2" />
                </button>
              ) : (
                <span className="flex items-center gap-0.5 rounded bg-ink-100 px-1.5 py-0.5 text-[10px] font-500 text-ink-400">
                  <Bus className="h-2.5 w-2.5" />
                  -
                </span>
              )}
              {/* 步行时间（始终展示，无数据显示 -） */}
              {walkingValid ? (
                <button
                  onClick={(e) => handleRouteClick(e, idx, "walking")}
                  className="flex items-center gap-0.5 rounded bg-moss-50 px-1.5 py-0.5 text-[10px] font-600 text-moss-700 transition-colors hover:bg-moss-100"
                >
                  <Footprints className="h-2.5 w-2.5" />
                  {formatCommuteTime(walkingRoute!.time)}
                  <ChevronRight className="h-2 w-2" />
                </button>
              ) : (
                <span className="flex items-center gap-0.5 rounded bg-ink-100 px-1.5 py-0.5 text-[10px] font-500 text-ink-400">
                  <Footprints className="h-2.5 w-2.5" />
                  -
                </span>
              )}
            </div>
          );
        })}
      </div>
    </button>
  );
}
