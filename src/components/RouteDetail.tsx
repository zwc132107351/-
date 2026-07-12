import { useEffect, useRef } from "react";
import { X, Car, Bus, Navigation, ExternalLink, Clock, Ruler, Footprints } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { loadAmap } from "@/utils/amap";
import { formatCommuteTime, cleanInstruction } from "@/utils/commute";
import { formatDistance } from "@/utils/geo";
import type { AmapInstance } from "@/types";

export function RouteDetail() {
  const { routeDetail, accommodations, places, setRouteDetail, apiKey, securityCode } = useAppStore();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapRef = useRef<any>(null);
  const AMapRef = useRef<AmapInstance | null>(null);

  const acc = routeDetail ? accommodations.find((a) => a.id === routeDetail.accId) : undefined;
  const placeIdx = routeDetail?.placeIdx ?? 0;
  const place = places[placeIdx];
  const route = routeDetail && acc
    ? routeDetail.mode === "driving"
      ? acc.drivingRoutes?.[placeIdx]
      : routeDetail.mode === "transit"
        ? acc.transitRoutes?.[placeIdx]
        : acc.walkingRoutes?.[placeIdx]
    : undefined;

  // 初始化迷你地图并绘制路线（必须在所有 early return 之前调用 hooks）
  useEffect(() => {
    if (!routeDetail || !acc || !route || !apiKey) return;
    if (!mapContainerRef.current) return;

    let cancelled = false;

    loadAmap(apiKey, securityCode).then((AMap) => {
      if (cancelled || !mapContainerRef.current) return;
      AMapRef.current = AMap;

      const origin = [acc.location.lng, acc.location.lat];
      const dest = [place?.location.lng ?? 0, place?.location.lat ?? 0];

      const map = new AMap.Map(mapContainerRef.current, {
        zoom: 13,
        center: origin,
        mapStyle: "amap://styles/whitesmoke",
        viewMode: "2D",
        dragEnable: true,
        zoomEnable: true,
        doubleClickZoom: true,
        keyboardEnable: false,
        scrollWheel: false,
        touchZoom: true,
      });
      mapRef.current = map;

      // 起点标记（住宿，琥珀色，带文字）
      const originMarker = new AMap.Marker({
        position: origin,
        content: `<div style="position:relative;display:flex;flex-direction:column;align-items:center;transform:translateY(-2px);">
          <div style="padding:2px 6px;border-radius:8px;background:#d97706;color:#fff;font-size:10px;font-weight:600;white-space:nowrap;box-shadow:0 1px 3px rgba(0,0,0,0.3);max-width:120px;overflow:hidden;text-overflow:ellipsis;">住宿·${acc.name.slice(0, 8)}</div>
          <div style="width:0;height:0;border:4px solid transparent;border-top-color:#d97706;margin-top:-1px;"></div>
          <div style="margin-top:-2px;width:10px;height:10px;border-radius:50%;background:#d97706;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.4);"></div>
        </div>`,
        offset: new AMap.Pixel(-60, -38),
      });
      // 终点标记（地点，墨绿色，带文字）
      const destMarker = new AMap.Marker({
        position: dest,
        content: `<div style="position:relative;display:flex;flex-direction:column;align-items:center;transform:translateY(-2px);">
          <div style="padding:2px 6px;border-radius:8px;background:#5d8540;color:#fff;font-size:10px;font-weight:600;white-space:nowrap;box-shadow:0 1px 3px rgba(0,0,0,0.3);max-width:120px;overflow:hidden;text-overflow:ellipsis;">${(place?.name ?? "").slice(0, 10)}</div>
          <div style="width:0;height:0;border:4px solid transparent;border-top-color:#5d8540;margin-top:-1px;"></div>
          <div style="margin-top:-2px;width:10px;height:10px;border-radius:50%;background:#5d8540;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.4);"></div>
        </div>`,
        offset: new AMap.Pixel(-60, -38),
      });
      map.add([originMarker, destMarker]);

      // 画路线 polyline
      console.info(`[栖点] 路线详情 path 点数: ${route.path.length}`, route.path.slice(0, 3));
      if (route.path.length > 1) {
        // 确保坐标都是 [lng, lat] 数组格式（高德 Polyline 需要）
        const cleanPath = route.path
          .map((p) => {
            if (Array.isArray(p) && p.length >= 2) return [Number(p[0]), Number(p[1])] as [number, number];
            // 兼容 LngLat 对象
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const obj = p as any;
            if (obj && typeof obj === "object" && "lng" in obj && "lat" in obj) {
              return [Number(obj.lng), Number(obj.lat)] as [number, number];
            }
            return null;
          })
          .filter((p): p is [number, number] => p !== null && !isNaN(p[0]) && !isNaN(p[1]));
        console.info(`[栖点] 清洗后 path 点数: ${cleanPath.length}`);

        if (cleanPath.length > 1) {
          const polyline = new AMap.Polyline({
            path: cleanPath,
            strokeColor: "#d97706",
            strokeWeight: 5,
            strokeOpacity: 0.9,
            lineJoin: "round",
            lineCap: "round",
            showDir: true, // 显示行驶方向箭头
          });
          map.add(polyline);
          map.setFitView([polyline, originMarker, destMarker], false, [40, 40, 40, 40]);
        } else {
          map.setFitView([originMarker, destMarker], false, [40, 40, 40, 40]);
        }
      } else {
        map.setFitView([originMarker, destMarker], false, [40, 40, 40, 40]);
      }
    });

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.destroy();
        mapRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeDetail?.accId, routeDetail?.placeIdx, routeDetail?.mode, apiKey]);

  if (!routeDetail) return null;
  if (!acc) {
    setRouteDetail(null);
    return null;
  }
  if (!route) return null;

  const modeLabel = routeDetail.mode === "driving" ? "驾车" : routeDetail.mode === "transit" ? "公交" : "步行";
  const ModeIcon = routeDetail.mode === "driving" ? Car : routeDetail.mode === "transit" ? Bus : Footprints;

  // 高德 URI 跳转链接
  const amapMode = routeDetail.mode === "driving" ? "car" : routeDetail.mode === "transit" ? "bus" : "walk";
  const amapRouteUrl = `https://uri.amap.com/navigation?to=${place?.location.lng},${place?.location.lat},${encodeURIComponent(place?.name ?? "")}&from=${acc.location.lng},${acc.location.lat},${encodeURIComponent(acc.name)}&mode=${amapMode}&src=栖点`;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-ink-900/40 backdrop-blur-sm"
      onClick={() => setRouteDetail(null)}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-[420px] flex-col rounded-t-2xl border border-ink-200 bg-ink-50 shadow-cardHover animate-fadeInUp"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 头部 */}
        <div className="flex items-start justify-between border-b border-ink-200/60 p-4">
          <div className="flex items-start gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-moss-100">
              <ModeIcon className="h-4 w-4 text-moss-700" />
            </span>
            <div>
              <h3 className="font-display text-base font-600 text-ink-900">
                {modeLabel}路线
              </h3>
              <p className="mt-0.5 text-xs text-ink-600">
                <span className="font-500 text-ink-800">{acc.name}</span>
                {" → "}
                <span className="font-500 text-ink-800">{place?.name}</span>
              </p>
            </div>
          </div>
          <button
            onClick={() => setRouteDetail(null)}
            className="rounded-lg p-1 text-ink-500 transition-colors hover:bg-ink-200 hover:text-ink-800"
            aria-label="关闭"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 迷你路线地图 */}
        <div className="h-[180px] w-full shrink-0 border-b border-ink-200/60 bg-ink-100">
          <div ref={mapContainerRef} className="h-full w-full" />
        </div>

        {/* 路线概览 */}
        <div className="grid grid-cols-3 gap-2 border-b border-ink-200/60 p-4">
          <div className="rounded-lg bg-moss-50 p-2.5 text-center">
            <div className="flex items-center justify-center gap-1 text-[10px] text-moss-600">
              <Clock className="h-2.5 w-2.5" />
              预计时间
            </div>
            <div className="mt-1 text-sm font-600 text-moss-700">
              {formatCommuteTime(route.time)}
            </div>
          </div>
          <div className="rounded-lg bg-ink-100 p-2.5 text-center">
            <div className="flex items-center justify-center gap-1 text-[10px] text-ink-500">
              <Ruler className="h-2.5 w-2.5" />
              总距离
            </div>
            <div className="mt-1 text-sm font-600 text-ink-800">
              {formatDistance(route.distance)}
            </div>
          </div>
          <div className="rounded-lg bg-ink-100 p-2.5 text-center">
            <div className="flex items-center justify-center gap-1 text-[10px] text-ink-500">
              <Footprints className="h-2.5 w-2.5" />
              步骤数
            </div>
            <div className="mt-1 text-sm font-600 text-ink-800">
              {route.steps.length}
            </div>
          </div>
        </div>

        {/* 路线步骤 */}
        <div className="scroll-thin flex-1 overflow-y-auto p-4">
          <h4 className="mb-2 flex items-center gap-1.5 text-sm font-600 text-moss-700">
            <Navigation className="h-3.5 w-3.5" />
            详细路线
          </h4>
          <div className="space-y-2">
            {route.steps.map((step, idx) => (
              <div
                key={idx}
                className="flex gap-2.5 rounded-lg bg-white p-2.5"
              >
                <div className="flex flex-col items-center">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-moss-700 text-[10px] font-600 text-ink-50">
                    {idx + 1}
                  </span>
                  {idx < route.steps.length - 1 && (
                    <div className="mt-1 h-full w-px flex-1 bg-ink-200" />
                  )}
                </div>
                <div className="min-w-0 flex-1 pb-1">
                  <p className="text-xs leading-relaxed text-ink-800">
                    {cleanInstruction(step.instruction) || "继续前行"}
                  </p>
                  {(step.distance > 0 || step.time > 0) && (
                    <div className="mt-1 flex items-center gap-2 text-[10px] text-ink-500">
                      {step.distance > 0 && (
                        <span className="flex items-center gap-0.5">
                          <Ruler className="h-2 w-2" />
                          {formatDistance(step.distance)}
                        </span>
                      )}
                      {step.time > 0 && (
                        <span className="flex items-center gap-0.5">
                          <Clock className="h-2 w-2" />
                          {formatCommuteTime(step.time)}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 底部操作 */}
        <div className="border-t border-ink-200/60 p-4">
          <a
            href={amapRouteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-moss-700 py-2.5 text-sm font-600 text-ink-50 transition-colors hover:bg-moss-800"
          >
            <ExternalLink className="h-4 w-4" />
            在高德地图中查看完整路线
          </a>
        </div>
      </div>
    </div>
  );
}
