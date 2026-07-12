import { X, Navigation, Phone, Car, Bus, Footprints } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { typeIcon, typeLabel } from "@/utils/amap";
import { formatDistance } from "@/utils/geo";
import { formatCommuteTime } from "@/utils/commute";

export function DistanceMatrix() {
  const { selectedId, accommodations, places, setSelectedId, setRouteDetail } = useAppStore();
  const acc = accommodations.find((a) => a.id === selectedId);

  if (!acc) return null;

  // 按直线距离排序，同时保留原始索引以便对应通勤时间
  const indexed = acc.distances.map((d, idx) => ({ d, idx }));
  indexed.sort((a, b) => a.d.distance - b.d.distance);
  const maxDist = indexed[indexed.length - 1]?.d.distance ?? 0;

  const hasDriving = acc.drivingRoutes && acc.drivingRoutes.some((r) => r && r.time > 0);
  const hasTransit = acc.transitRoutes && acc.transitRoutes.some((r) => r && r.time > 0);
  const hasWalking = acc.walkingRoutes && acc.walkingRoutes.some((r) => r && r.time > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink-900/40 backdrop-blur-sm"
      onClick={() => setSelectedId(null)}
    >
      <div
        className="max-h-[85vh] w-full max-w-[420px] overflow-y-auto scroll-thin rounded-t-2xl border border-ink-200 bg-ink-50 p-4 shadow-cardHover animate-fadeInUp"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-3">
            <span className="text-2xl leading-none">{typeIcon(acc.type)}</span>
            <div>
              <h3 className="font-display text-xl font-600 text-ink-900">{acc.name}</h3>
              <div className="mt-1 flex items-center gap-2 text-xs text-ink-600">
                <span className="rounded bg-ink-200/60 px-1.5 py-0.5 font-500">
                  {typeLabel(acc.type)}
                </span>
                {acc.rating !== undefined && acc.rating > 0 && (
                  <span>★ {acc.rating.toFixed(1)}</span>
                )}
                {acc.price !== undefined && acc.price > 0 && (
                  <span className="text-amber-600">¥{acc.price}/晚</span>
                )}
              </div>
            </div>
          </div>
          <button
            onClick={() => setSelectedId(null)}
            className="rounded-lg p-1 text-ink-500 transition-colors hover:bg-ink-200 hover:text-ink-800"
            aria-label="关闭"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {acc.address && (
          <p className="mt-2 text-sm text-ink-600">{acc.address}</p>
        )}

        {acc.tel && (
          <a
            href={`tel:${acc.tel}`}
            className="mt-2 inline-flex items-center gap-1 text-xs text-moss-600 hover:underline"
          >
            <Phone className="h-3 w-3" />
            {acc.tel}
          </a>
        )}

        <div className="mt-4">
          <h4 className="mb-2 flex items-center gap-1.5 text-sm font-600 text-moss-700">
            <Navigation className="h-3.5 w-3.5" />
            到各地点距离
            {(hasDriving || hasTransit || hasWalking) && (
              <span className="ml-auto text-[10px] font-500 text-ink-500">
                直线 / {hasDriving && "驾车"} {hasDriving && (hasTransit || hasWalking) && "/"} {hasTransit && "公交"} {hasTransit && hasWalking && "/"} {hasWalking && "步行"}
              </span>
            )}
          </h4>
          <div className="space-y-1.5">
            {indexed.map(({ d, idx }) => {
              const place = places.find((p) => p.id === d.placeId);
              const ratio = maxDist > 0 ? d.distance / maxDist : 0;
              const barColor = ratio > 0.7 ? "bg-amber-500" : ratio > 0.4 ? "bg-amber-400" : "bg-moss-400";
              const drivingRoute = acc.drivingRoutes?.[idx];
              const transitRoute = acc.transitRoutes?.[idx];
              const walkingRoute = acc.walkingRoutes?.[idx];
              return (
                <div
                  key={d.placeId}
                  className="rounded-lg bg-white px-3 py-2"
                >
                  <div className="flex items-center gap-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-moss-700 text-[10px] font-600 text-ink-50">
                      {places.findIndex((p) => p.id === d.placeId) + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm text-ink-800">
                      {place?.name ?? d.placeName}
                    </span>
                    <div className="h-1.5 w-16 overflow-hidden rounded-full bg-ink-200">
                      <div
                        className={`h-full rounded-full transition-all ${barColor}`}
                        style={{ width: `${Math.max(8, ratio * 100)}%` }}
                      />
                    </div>
                    <span className="w-16 text-right text-xs font-600 text-ink-700">
                      {formatDistance(d.distance)}
                    </span>
                  </div>
                  {(hasDriving || hasTransit || hasWalking) && ((drivingRoute && drivingRoute.time > 0) || (transitRoute && transitRoute.time > 0) || (walkingRoute && walkingRoute.time > 0)) && (
                    <div className="mt-1.5 flex items-center gap-2 pl-7 text-[11px]">
                      {drivingRoute && drivingRoute.time > 0 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setRouteDetail({ accId: acc.id, placeIdx: idx, mode: "driving" });
                          }}
                          className="flex items-center gap-1 rounded bg-moss-50 px-1.5 py-0.5 font-600 text-moss-700 transition-colors hover:bg-moss-100"
                        >
                          <Car className="h-2.5 w-2.5" />
                          {formatCommuteTime(drivingRoute.time)}
                        </button>
                      )}
                      {transitRoute && transitRoute.time > 0 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setRouteDetail({ accId: acc.id, placeIdx: idx, mode: "transit" });
                          }}
                          className="flex items-center gap-1 rounded bg-moss-50 px-1.5 py-0.5 font-600 text-moss-700 transition-colors hover:bg-moss-100"
                        >
                          <Bus className="h-2.5 w-2.5" />
                          {formatCommuteTime(transitRoute.time)}
                        </button>
                      )}
                      {walkingRoute && walkingRoute.time > 0 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setRouteDetail({ accId: acc.id, placeIdx: idx, mode: "walking" });
                          }}
                          className="flex items-center gap-1 rounded bg-moss-50 px-1.5 py-0.5 font-600 text-moss-700 transition-colors hover:bg-moss-100"
                        >
                          <Footprints className="h-2.5 w-2.5" />
                          {formatCommuteTime(walkingRoute.time)}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-ink-100 p-3 text-center">
          <div>
            <div className="text-xs text-ink-500">距中心点</div>
            <div className="mt-0.5 text-sm font-600 text-moss-700">
              {formatDistance(acc.distanceToCentroid)}
            </div>
          </div>
          <div>
            <div className="text-xs text-ink-500">平均距离</div>
            <div className="mt-0.5 text-sm font-600 text-ink-800">
              {formatDistance(
                acc.distances.reduce((s, d) => s + d.distance, 0) / acc.distances.length,
              )}
            </div>
          </div>
          <div>
            <div className="text-xs text-ink-500">最远距离</div>
            <div className="mt-0.5 text-sm font-600 text-amber-600">
              {formatDistance(maxDist)}
            </div>
          </div>
        </div>

        <a
          href={`https://uri.amap.com/marker?position=${acc.location.lng},${acc.location.lat}&name=${encodeURIComponent(acc.name)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-moss-700 py-2.5 text-sm font-600 text-ink-50 transition-colors hover:bg-moss-800"
        >
          <Navigation className="h-4 w-4" />
          在高德地图中查看
        </a>
      </div>
    </div>
  );
}
