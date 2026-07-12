import AMapLoader from "@amap/amap-jsapi-loader";
import type {
  AmapInstance,
  Accommodation,
  AccommodationType,
  PlaceSuggestion,
} from "@/types";

// 高德地图 JS API Key / 安全密钥 的 localStorage 键名
const API_KEY_STORAGE = "qidian_amap_key";
const SECURITY_CODE_STORAGE = "qidian_amap_security";

// 环境变量内置 Key（构建时注入），localStorage 作为用户自定义覆盖
const ENV_API_KEY = import.meta.env.VITE_AMAP_KEY as string | undefined;
const ENV_SECURITY = import.meta.env.VITE_AMAP_SECURITY as string | undefined;

export function getStoredApiKey(): string {
  // 优先 localStorage（用户自定义），其次环境变量（内置）
  const local = localStorage.getItem(API_KEY_STORAGE);
  return local ?? ENV_API_KEY ?? "";
}

export function setStoredApiKey(key: string): void {
  localStorage.setItem(API_KEY_STORAGE, key);
}

export function getStoredSecurityCode(): string {
  const local = localStorage.getItem(SECURITY_CODE_STORAGE);
  return local ?? ENV_SECURITY ?? "";
}

export function setStoredSecurityCode(code: string): void {
  localStorage.setItem(SECURITY_CODE_STORAGE, code);
}

// 是否使用环境变量内置 Key（用于 UI 判断是否显示设置入口）
export function hasBuiltinKey(): boolean {
  return Boolean(ENV_API_KEY);
}

let amapPromise: Promise<AmapInstance> | null = null;
let loadedSignature = "";

/**
 * 加载高德地图 JS API
 * - Key 或安全密钥变化时，调用 loader.reset() 彻底清除旧脚本再重新加载
 * - 安全密钥必须在脚本注入前设置到 window._AMapSecurityConfig
 */
export function loadAmap(apiKey: string, securityCode?: string): Promise<AmapInstance> {
  if (!apiKey) return Promise.reject(new Error("请先填入高德地图 Web JS API Key"));

  const sec = securityCode ?? "";
  const signature = `${apiKey}|${sec}`;

  // 签名相同且已有缓存 → 直接返回
  if (amapPromise && loadedSignature === signature) return amapPromise;

  console.info("[栖点] 重新加载高德 JS API，签名:", signature);

  // 签名变化 → 必须先 reset 清除 loader 内部缓存和 window.AMap
  // 否则 loader 会复用旧脚本，安全密钥不会重新生效
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const loader = AMapLoader as any;
  if (loadedSignature && typeof loader.reset === "function") {
    console.info("[栖点] 调用 AMapLoader.reset() 清除旧实例");
    loader.reset();
  }
  // 同时清除已注入页面的 script 标签（reset 不负责这个）
  document.querySelectorAll('script[src*="webapi.amap.com/maps"]').forEach((s) => s.remove());

  amapPromise = null;
  loadedSignature = signature;

  // 高德 JS API 2.0 强制要求安全密钥（securityJsCode）
  // 必须在 AMapLoader.load 之前设置全局配置
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = window as any;
  if (sec) {
    w._AMapSecurityConfig = { securityJsCode: sec };
    console.info("[栖点] 已设置 _AMapSecurityConfig");
  } else {
    delete w._AMapSecurityConfig;
    console.warn("[栖点] 未配置安全密钥，JS API 2.0 搜索功能将不可用");
  }

  amapPromise = AMapLoader.load({
    key: apiKey,
    version: "2.0",
    plugins: [
      "AMap.PlaceSearch",
      "AMap.Geocoder",
      "AMap.AutoComplete",
      "AMap.GeometryUtil",
      "AMap.Driving",
      "AMap.Transfer",
      "AMap.Walking",
    ],
  })
    .then((AMap: AmapInstance) => {
      console.info("[栖点] 高德 JS API 加载成功");
      return AMap;
    })
    .catch((err: unknown) => {
      console.error("[栖点] 高德 JS API 加载失败:", err);
      amapPromise = null;
      loadedSignature = "";
      throw err;
    }) as Promise<AmapInstance>;

  return amapPromise;
}

/**
 * 关键词搜索地点建议（用于输入框自动补全）
 * 返回 { suggestions, status, error, rawResult } 以便 UI 显示诊断信息
 */
export async function searchPlaceSuggestions(
  AMap: AmapInstance,
  keyword: string,
  city?: string,
): Promise<{ suggestions: PlaceSuggestion[]; status: string; error?: string; rawResult?: string }> {
  return new Promise((resolve) => {
    const placeSearch = new AMap.PlaceSearch({
      pageSize: 10,
      pageIndex: 1,
      city: city ?? "全国",
      citylimit: false,
      extensions: "all",
    });
    placeSearch.search(keyword, (status: string, result: { pois?: unknown[]; poiList?: { pois?: unknown[] } } | string) => {
      // 把原始结果存下来给诊断面板用
      let rawResult = "";
      try {
        rawResult = typeof result === "string" ? result : JSON.stringify(result, null, 2);
      } catch {
        rawResult = String(result);
      }
      console.info("[栖点] 地点搜索回调 status:", status, "rawResult:", rawResult);

      if (status !== "complete") {
        resolve({ suggestions: [], status, error: rawResult || "搜索失败", rawResult });
        return;
      }

      // 高德返回结构可能是 { pois: [] } 或 { poiList: { pois: [] } }
      const r = result as { pois?: unknown[]; poiList?: { pois?: unknown[] } };
      const pois = r.pois ?? r.poiList?.pois ?? [];

      if (pois.length === 0) {
        resolve({ suggestions: [], status, error: "高德返回 0 条 POI", rawResult });
        return;
      }

      const suggestions: PlaceSuggestion[] = (pois as Array<Record<string, unknown>>)
        .map((poi) => {
          // location 可能是 [lng, lat] 数组、{lng, lat} 对象、或 "lng,lat" 字符串
          const loc = poi.location;
          let lng = 0;
          let lat = 0;
          if (Array.isArray(loc) && loc.length >= 2) {
            lng = Number(loc[0]);
            lat = Number(loc[1]);
          } else if (loc && typeof loc === "object") {
            const l = loc as { lng: number; lat: number };
            lng = Number(l.lng);
            lat = Number(l.lat);
          } else if (typeof loc === "string" && loc.includes(",")) {
            const [lngStr, latStr] = loc.split(",");
            lng = Number(lngStr);
            lat = Number(latStr);
          }
          return {
            id: String(poi.id ?? `${poi.name}-${lng}-${lat}`),
            name: String(poi.name ?? ""),
            address: String(poi.address ?? poi.adname ?? ""),
            location: { lng, lat },
          };
        })
        .filter((s) => !isNaN(s.location.lng) && !isNaN(s.location.lat) && s.location.lng !== 0);

      if (suggestions.length === 0) {
        resolve({
          suggestions: [],
          status,
          error: `高德返回 ${pois.length} 条 POI 但均无坐标`,
          rawResult,
        });
        return;
      }
      resolve({ suggestions, status, rawResult });
    });
  });
}

/**
 * 住宿类型 → 高德搜索关键词
 */
function typeToKeyword(type: AccommodationType): string {
  switch (type) {
    case "hotel":
      return "酒店";
    case "bnb":
      return "民宿";
    case "community":
      return "小区";
  }
}

/**
 * 住宿类型 → 中文标签
 */
export function typeLabel(type: AccommodationType): string {
  switch (type) {
    case "hotel":
      return "酒店";
    case "bnb":
      return "民宿";
    case "community":
      return "小区";
  }
}

/**
 * 住宿类型 → emoji 图标
 */
export function typeIcon(type: AccommodationType): string {
  switch (type) {
    case "hotel":
      return "🏨";
    case "bnb":
      return "🏡";
    case "community":
      return "🏘️";
  }
}

interface AmapPoi {
  id?: string;
  name?: string;
  type?: string;
  address?: string;
  location?: unknown; // 可能是 [lng,lat]、{lng,lat}、"lng,lat"
  tel?: string;
  rating?: string;
  biz_ext?: { rating?: string; cost?: string };
  photos?: unknown;
}

/**
 * 从高德 POI 的 location 字段提取经纬度
 * 高德返回格式不固定：可能是 [lng,lat] 数组、{lng,lat} 对象、"lng,lat" 字符串
 */
function parseLocation(loc: unknown): { lng: number; lat: number } | null {
  if (Array.isArray(loc) && loc.length >= 2) {
    const lng = Number(loc[0]);
    const lat = Number(loc[1]);
    if (!isNaN(lng) && !isNaN(lat) && lng !== 0) return { lng, lat };
  } else if (loc && typeof loc === "object") {
    const l = loc as { lng?: number; lat?: number };
    const lng = Number(l.lng);
    const lat = Number(l.lat);
    if (!isNaN(lng) && !isNaN(lat) && lng !== 0) return { lng, lat };
  } else if (typeof loc === "string" && loc.includes(",")) {
    const [lngStr, latStr] = loc.split(",");
    const lng = Number(lngStr);
    const lat = Number(latStr);
    if (!isNaN(lng) && !isNaN(lat) && lng !== 0) return { lng, lat };
  }
  return null;
}

/**
 * 在指定中心点周边搜索住宿
 * - 支持传入多个圆心（多源搜索），合并去重，扩大候选池
 * - 多源搜索会覆盖每个旅游地点周边，避免几何中心点落在不可通行区域导致的漏搜
 */
export async function searchAccommodationsNearby(
  AMap: AmapInstance,
  centers: { lng: number; lat: number }[],
  types: AccommodationType[],
  radius: number,
): Promise<Omit<Accommodation, "distanceToCentroid" | "distances">[]> {
  const results: Omit<Accommodation, "distanceToCentroid" | "distances">[] = [];
  const seenIds = new Set<string>();
  let firstError = "";

  // 单点兼容：保证 centers 非空
  const centerList = centers.length > 0 ? centers : [{ lng: 0, lat: 0 }];

  for (let ci = 0; ci < centerList.length; ci++) {
    const center = centerList[ci];
    for (const type of types) {
      const keyword = typeToKeyword(type);
      await new Promise<void>((resolve) => {
        const placeSearch = new AMap.PlaceSearch({
          pageSize: 25,
          pageIndex: 1,
          type: type === "community" ? "120300" : "100000",
          extensions: "all",
        });
        placeSearch.searchNearBy(
          keyword,
          [center.lng, center.lat],
          radius,
          (status: string, result: { pois?: AmapPoi[]; poiList?: { pois?: AmapPoi[] } } | string) => {
            console.info(`[栖点] 住宿搜索(圆心${ci}/${centerList.length} ${keyword})回调 status:`, status);
            if (status === "complete") {
              const r = result as { pois?: AmapPoi[]; poiList?: { pois?: AmapPoi[] } };
              const pois = r.pois ?? r.poiList?.pois ?? [];
              console.info(`[栖点] 住宿搜索(圆心${ci} ${keyword})返回 ${pois.length} 条 POI`);
              for (const poi of pois) {
                const loc = parseLocation(poi.location);
                if (!loc) continue;
                const id = String(poi.id ?? `${poi.name}-${loc.lng}`);
                if (seenIds.has(id)) continue;
                seenIds.add(id);

                const ratingStr = poi.biz_ext?.rating ?? poi.rating;
                const costStr = poi.biz_ext?.cost;
                // photos 可能是数组、对象或 undefined，安全提取 url 列表
                let photos: string[] | undefined;
                if (Array.isArray(poi.photos)) {
                  photos = (poi.photos as Array<{ url?: string }>)
                    .map((p) => p.url)
                    .filter((u): u is string => typeof u === "string" && !!u);
                }

                results.push({
                  id,
                  name: String(poi.name ?? "未知"),
                  type,
                  address: String(poi.address ?? ""),
                  location: loc,
                  rating: ratingStr ? parseFloat(ratingStr) : undefined,
                  price: costStr ? parseFloat(costStr) : undefined,
                  tel: poi.tel ? String(poi.tel) : undefined,
                  photos,
                });
              }
            } else {
              const msg = typeof result === "string" ? result : status;
              console.warn(`[栖点] 住宿搜索(圆心${ci} ${keyword})失败:`, status, result);
              if (!firstError) firstError = msg;
            }
            resolve();
          },
        );
      });
    }
  }

  console.info(`[栖点] 多源住宿搜索(${centerList.length}个圆心)总计返回 ${results.length} 条结果`);

  // 如果一个结果都没有且出现过错误，抛出错误给上层提示用户
  if (results.length === 0 && firstError) {
    throw new Error(firstError);
  }

  return results;
}
