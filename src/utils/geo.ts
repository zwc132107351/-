import type { LatLng, Place, Accommodation, SortBy } from "@/types";

/**
 * 根据地点分布自动计算多源搜索半径
 * 策略：地点间最大距离 / 2 + 2km 缓冲，限制在 5-20km
 * - 保证覆盖所有地点间的中间区域（路网可达的住宿）
 * - 上限 20km 避免结果过于分散，下限 5km 保证有候选
 */
export function calcAutoSearchRadius(points: LatLng[]): number {
  if (points.length < 2) return 5000;
  let maxDist = 0;
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      maxDist = Math.max(maxDist, haversineDistance(points[i], points[j]));
    }
  }
  const radius = maxDist / 2 + 2000;
  return Math.min(Math.max(radius, 5000), 20000);
}

/**
 * 计算多个经纬度坐标的几何中心点（简单算术平均）
 * 适用于小范围（城市级）地点聚合，球面误差可忽略
 */
export function calculateCentroid(points: LatLng[]): LatLng | null {
  if (points.length === 0) return null;
  const sum = points.reduce(
    (acc, p) => ({ lng: acc.lng + p.lng, lat: acc.lat + p.lat }),
    { lng: 0, lat: 0 },
  );
  return { lng: sum.lng / points.length, lat: sum.lat / points.length };
}

/**
 * 使用 Haversine 公式计算两点间球面距离（米）
 */
export function haversineDistance(a: LatLng, b: LatLng): number {
  const R = 6371000; // 地球半径(米)
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * 格式化距离显示
 */
export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

/**
 * 计算某住宿到所有地点的距离，并返回最大距离（用于评估"适中"程度）
 */
export function computeAccommodationDistances(
  acc: { id: string; location: LatLng },
  places: Place[],
): { distances: { placeId: string; placeName: string; distance: number }[]; maxDistance: number } {
  const distances = places.map((p) => ({
    placeId: p.id,
    placeName: p.name,
    distance: haversineDistance(acc.location, p.location),
  }));
  const maxDistance = distances.reduce((m, d) => Math.max(m, d.distance), 0);
  return { distances, maxDistance };
}

/**
 * 计算住宿的通勤时间总和（秒）
 */
function sumCommute(routes: { time: number }[] | undefined): number {
  if (!routes || routes.length === 0) return Infinity;
  return routes.reduce((s, r) => s + (r && r.time > 0 ? r.time : 0), 0);
}

/**
 * 计算到各地点通勤指标的均衡度（最大值 - 最小值）
 * 差值越小，说明到各地点越"均衡"，即真正的居中点
 * - driving/walking 用 distance（实际路网距离）
 * - transit 用 time（闲时预估通勤时间）
 */
function routeSpread(
  routes: ({ time: number; distance: number } | null)[] | undefined,
  field: "time" | "distance",
): number {
  if (!routes || routes.length === 0) return Infinity;
  const valid = routes.filter((r): r is { time: number; distance: number } => r !== null && r[field] > 0);
  if (valid.length === 0) return Infinity;
  const values = valid.map((r) => r[field]);
  return Math.max(...values) - Math.min(...values);
}

/**
 * 按指定方式排序住宿列表
 * - driving/walking/transit：按到各地点的均衡度升序（差值越小越居中）
 *   · 驾车/步行看实际路网距离均衡
 *   · 公交看闲时通勤时间均衡
 * - rating/price：按评分/价格排序
 */
export function sortAccommodations(
  list: Accommodation[],
  sortBy: SortBy,
): Accommodation[] {
  const sorted = [...list];
  if (sortBy === "rating") {
    sorted.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  } else if (sortBy === "price") {
    sorted.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
  } else if (sortBy === "driving") {
    // 驾车居中：到各地点实际行驶距离最均衡
    sorted.sort((a, b) => routeSpread(a.drivingRoutes, "distance") - routeSpread(b.drivingRoutes, "distance"));
  } else if (sortBy === "walking") {
    // 步行居中：到各地点实际步行距离最均衡
    sorted.sort((a, b) => routeSpread(a.walkingRoutes, "distance") - routeSpread(b.walkingRoutes, "distance"));
  } else if (sortBy === "transit") {
    // 公交居中：到各地点闲时通勤时间最均衡
    sorted.sort((a, b) => routeSpread(a.transitRoutes, "time") - routeSpread(b.transitRoutes, "time"));
  }
  return sorted;
}
