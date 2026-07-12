import { useEffect, useRef } from "react";
import { MapPin, Crosshair } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { loadAmap } from "@/utils/amap";
import type { AmapInstance } from "@/types";

export function MapView() {
  const { apiKey, securityCode, places, centroid, accommodations, selectedId, setSelectedId } = useAppStore();
  const containerRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapRef = useRef<any>(null);
  const AMapRef = useRef<AmapInstance | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markersRef = useRef<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const centroidMarkerRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const accMarkersRef = useRef<any[]>([]);

  // 初始化地图
  useEffect(() => {
    if (!apiKey || !containerRef.current || mapRef.current) return;

    let cancelled = false;
    loadAmap(apiKey, securityCode).then((AMap) => {
      if (cancelled || !containerRef.current) return;
      AMapRef.current = AMap;
      mapRef.current = new AMap.Map(containerRef.current, {
        zoom: 12,
        center: [116.397428, 39.90923],
        mapStyle: "amap://styles/whitesmoke",
        viewMode: "2D",
      });
    });

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.destroy();
        mapRef.current = null;
      }
    };
  }, [apiKey, securityCode]);

  // 更新地点标记
  useEffect(() => {
    const AMap = AMapRef.current;
    const map = mapRef.current;
    if (!AMap || !map) return;

    // 清除旧标记
    markersRef.current.forEach((m) => map.remove(m));
    markersRef.current = [];

    places.forEach((p, idx) => {
      const marker = new AMap.Marker({
        position: [p.location.lng, p.location.lat],
        title: p.name,
        label: {
          content: `<div style="background:#1a3d2e;color:#f5ecd9;font-size:11px;font-weight:600;padding:1px 6px;border-radius:8px;border:1px solid #f5ecd9;">${idx + 1}</div>`,
          direction: "top",
        },
      });
      map.add(marker);
      markersRef.current.push(marker);
    });

    // 自适应视野
    if (places.length > 0) {
      map.setFitView(markersRef.current, false, [60, 60, 60, 60]);
    }
  }, [places]);

  // 更新中心点标记和搜索半径圆
  useEffect(() => {
    const AMap = AMapRef.current;
    const map = mapRef.current;
    if (!AMap || !map) return;

    // 清除旧中心点
    if (centroidMarkerRef.current) {
      map.remove(centroidMarkerRef.current);
      centroidMarkerRef.current = null;
    }

    if (!centroid) return;

    // 中心点标记（带脉冲动画的自定义内容）
    const centerContent = `<div style="position:relative;width:18px;height:18px;">
      <div style="position:absolute;inset:0;border-radius:50%;background:rgba(217,119,6,0.4);animation:pulseRing 2s cubic-bezier(0.4,0,0.6,1) infinite;"></div>
      <div style="position:absolute;inset:0;border-radius:50%;background:rgba(217,119,6,0.4);animation:pulseRing 2s cubic-bezier(0.4,0,0.6,1) infinite;animation-delay:1s;"></div>
      <div style="position:absolute;inset:3px;border-radius:50%;background:#d97706;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>
    </div>`;
    centroidMarkerRef.current = new AMap.Marker({
      position: [centroid.lng, centroid.lat],
      content: centerContent,
      offset: new AMap.Pixel(-9, -9),
      title: "几何中心点",
    });
    map.add(centroidMarkerRef.current);
  }, [centroid]);

  // 更新住宿标记
  useEffect(() => {
    const AMap = AMapRef.current;
    const map = mapRef.current;
    if (!AMap || !map) return;

    accMarkersRef.current.forEach((m) => map.remove(m));
    accMarkersRef.current = [];

    accommodations.forEach((acc) => {
      const isSelected = acc.id === selectedId;
      const color = isSelected ? "#d97706" : "#5d8540";
      const size = isSelected ? 16 : 12;
      const content = `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.3);cursor:pointer;"></div>`;
      const marker = new AMap.Marker({
        position: [acc.location.lng, acc.location.lat],
        content,
        offset: new AMap.Pixel(-size / 2, -size / 2),
        title: acc.name,
      });
      marker.on("click", () => setSelectedId(acc.id));
      map.add(marker);
      accMarkersRef.current.push(marker);
    });
  }, [accommodations, selectedId, setSelectedId]);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl border border-ink-200 bg-ink-100 shadow-card">
      <div ref={containerRef} className="h-full w-full" />

      {!apiKey && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink-50/80 backdrop-blur-sm">
          <Crosshair className="h-8 w-8 text-ink-400" />
          <p className="text-sm text-ink-600">请先配置高德地图 API Key</p>
        </div>
      )}

      {apiKey && places.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2">
          <MapPin className="h-8 w-8 text-ink-300" />
          <p className="text-sm text-ink-500">点击"+"添加旅游地点，地图自动定位</p>
        </div>
      )}

      {centroid && (
        <div className="absolute bottom-4 left-4 rounded-lg border border-ink-200 bg-white/90 px-3 py-1.5 text-xs font-500 text-ink-700 shadow-card backdrop-blur-sm">
          <span className="text-amber-600">●</span> 中心点：
          {centroid.lng.toFixed(4)}, {centroid.lat.toFixed(4)}
        </div>
      )}
    </div>
  );
}
