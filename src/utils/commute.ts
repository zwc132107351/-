import type { AmapInstance, LatLng, Place } from "@/types";

// 从高德路径点提取 [lng, lat] 坐标
// 兼容三种格式：[lng,lat] 数组、{lng,lat} 对象、高德 LngLat 实例（有 getLng/getLat 方法）
function extractPathPoint(p: unknown): [number, number] | null {
  if (Array.isArray(p) && p.length >= 2) {
    const lng = Number(p[0]);
    const lat = Number(p[1]);
    if (!isNaN(lng) && !isNaN(lat) && lng !== 0) return [lng, lat];
  }
  if (p && typeof p === "object") {
    const obj = p as { lng?: number; lat?: number; getLng?: () => number; getLat?: () => number };
    if (typeof obj.getLng === "function" && typeof obj.getLat === "function") {
      const lng = Number(obj.getLng());
      const lat = Number(obj.getLat());
      if (!isNaN(lng) && !isNaN(lat) && lng !== 0) return [lng, lat];
    }
    if ("lng" in obj && "lat" in obj) {
      const lng = Number(obj.lng);
      const lat = Number(obj.lat);
      if (!isNaN(lng) && !isNaN(lat) && lng !== 0) return [lng, lat];
    }
  }
  return null;
}

// 单个路线步骤（驾车/公交通用）
export interface RouteStep {
  instruction: string; // 高德返回的步骤描述（含 HTML）
  distance: number; // 本段距离(米)
  time: number; // 本段时间(秒)
}

// 完整路线信息
export interface RouteResult {
  time: number; // 总时间(秒)
  distance: number; // 总距离(米)
  steps: RouteStep[]; // 路线步骤
  mode: "driving" | "transit" | "walking"; // 交通方式
  path: [number, number][]; // 路线坐标点 [[lng, lat], ...]，用于地图绘制
}

/**
 * 计算两点间驾车路线（返回最快路线的完整信息）
 */
function calcDriving(AMap: AmapInstance, origin: LatLng, dest: LatLng): Promise<RouteResult | null> {
  return new Promise((resolve) => {
    const driving = new AMap.Driving({
      // policy 用枚举值或数字 0（LEAST_TIME）作为后备
      policy: AMap.DrivingPolicy?.LEAST_TIME ?? 0,
      ferry: 1,
    });
    driving.search(
      [origin.lng, origin.lat],
      [dest.lng, dest.lat],
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (status: string, result: any) => {
        if (status === "complete" && result.routes && result.routes.length > 0) {
          const route = result.routes[0];
          const steps: RouteStep[] = (route.steps ?? []).map((s: any) => ({
            instruction: s.instruction ?? "",
            distance: s.distance ?? 0,
            time: s.time ?? 0,
          }));
          // 合并所有 step 的 path 坐标，用于地图绘制 polyline
          const path: [number, number][] = [];
          for (const s of route.steps ?? []) {
            const sp = s.path;
            if (Array.isArray(sp)) {
              for (const p of sp) {
                const pt = extractPathPoint(p);
                if (pt) path.push(pt);
              }
            }
          }
          console.info(`[栖点] 驾车路线 path 点数: ${path.length}`);
          resolve({
            time: route.time ?? 0,
            distance: route.distance ?? 0,
            steps,
            mode: "driving",
            path,
          });
        } else {
          console.warn(`[栖点] 驾车规划失败 status=${status}`, result?.info ?? "", result);
          resolve(null);
        }
      },
    );
  });
}

/**
 * 计算两点间公交路线（返回最快方案的完整信息）
 * city 参数为城市名或 adcode，公交规划必填
 */
function calcTransit(
  AMap: AmapInstance,
  origin: LatLng,
  dest: LatLng,
  city: string,
): Promise<RouteResult | null> {
  return new Promise((resolve) => {
    const transfer = new AMap.Transfer({
      city,
      policy: AMap.TransferPolicy.LEAST_TIME,
    });
    transfer.search(
      [origin.lng, origin.lat],
      [dest.lng, dest.lat],
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (status: string, result: any) => {
        if (status === "complete" && result.plans && result.plans.length > 0) {
          const plan = result.plans[0];
          // 公交的步骤在 segments 字段，合并为统一格式
          const steps: RouteStep[] = (plan.segments ?? []).map((s: any) => ({
            instruction: s.instruction ?? "",
            distance: s.distance ?? 0,
            time: s.time ?? 0,
          }));
          // 合并 segment 的 riding.path 和 walking.path 坐标
          const path: [number, number][] = [];
          for (const seg of plan.segments ?? []) {
            const paths = [seg?.riding?.path, seg?.walking?.path];
            for (const sp of paths) {
              if (Array.isArray(sp)) {
                for (const p of sp) {
                  const pt = extractPathPoint(p);
                  if (pt) path.push(pt);
                }
              }
            }
          }
          console.info(`[栖点] 公交路线 path 点数: ${path.length}`);
          resolve({
            time: plan.time ?? 0,
            distance: plan.distance ?? 0,
            steps,
            mode: "transit",
            path,
          });
        } else {
          console.warn(`[栖点] 公交规划失败 status=${status} city=${city}`, result?.info ?? "");
          resolve(null);
        }
      },
    );
  });
}

/**
 * 批量计算住宿到所有地点的驾车路线
 * 返回与 places 索引对应的路线数组，失败为 null
 */
export async function calcDrivingRoutes(
  AMap: AmapInstance,
  origin: LatLng,
  places: Place[],
): Promise<(RouteResult | null)[]> {
  const promises = places.map((p) => calcDriving(AMap, origin, p.location));
  return Promise.all(promises);
}

/**
 * 批量计算住宿到所有地点的公交路线
 */
export async function calcTransitRoutes(
  AMap: AmapInstance,
  origin: LatLng,
  places: Place[],
  city: string,
): Promise<(RouteResult | null)[]> {
  const promises = places.map((p) => calcTransit(AMap, origin, p.location, city));
  return Promise.all(promises);
}

/**
 * 计算两点间步行路线
 */
function calcWalking(AMap: AmapInstance, origin: LatLng, dest: LatLng): Promise<RouteResult | null> {
  return new Promise((resolve) => {
    const walking = new AMap.Walking({});
    walking.search(
      [origin.lng, origin.lat],
      [dest.lng, dest.lat],
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (status: string, result: any) => {
        if (status === "complete" && result.routes && result.routes.length > 0) {
          const route = result.routes[0];
          const steps: RouteStep[] = (route.steps ?? []).map((s: any) => ({
            instruction: s.instruction ?? "",
            distance: s.distance ?? 0,
            time: s.time ?? 0,
          }));
          // 合并 step 的 path 坐标
          const path: [number, number][] = [];
          for (const s of route.steps ?? []) {
            const sp = s.path;
            if (Array.isArray(sp)) {
              for (const p of sp) {
                const pt = extractPathPoint(p);
                if (pt) path.push(pt);
              }
            }
          }
          console.info(`[栖点] 步行路线 path 点数: ${path.length}`);
          resolve({
            time: route.time ?? 0,
            distance: route.distance ?? 0,
            steps,
            mode: "walking",
            path,
          });
        } else {
          console.warn(`[栖点] 步行规划失败 status=${status}`, result?.info ?? "");
          resolve(null);
        }
      },
    );
  });
}

/**
 * 批量计算住宿到所有地点的步行路线
 */
export async function calcWalkingRoutes(
  AMap: AmapInstance,
  origin: LatLng,
  places: Place[],
): Promise<(RouteResult | null)[]> {
  const promises = places.map((p) => calcWalking(AMap, origin, p.location));
  return Promise.all(promises);
}

/**
 * 格式化通勤时间
 */
export function formatCommuteTime(seconds: number): string {
  if (seconds <= 0) return "-";
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} 分钟`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}小时${m}分` : `${h}小时`;
}

/**
 * 清理高德步骤描述里的 HTML 标签
 */
export function cleanInstruction(html: string): string {
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * 从地点列表推断城市名（先尝试地址正则，失败再用逆地理编码）
 */
export function inferCity(places: Place[]): string {
  if (places.length === 0) return "";
  // 先尝试从地址匹配
  for (const p of places) {
    const addr = p.address ?? "";
    const cityMatch = addr.match(/(北京|上海|广州|深圳|杭州|南京|成都|武汉|西安|重庆|苏州|天津|长沙|郑州|青岛|大连|厦门|昆明|三亚|宁波|无锡|合肥|福州|济南|沈阳|哈尔滨|长春|南昌|贵阳|兰州|太原|石家庄|呼和浩特|银川|西宁|乌鲁木齐|拉萨|海口|南宁|石家庄)/);
    if (cityMatch) return cityMatch[1];
  }
  return "";
}

/**
 * 通过高德逆地理编码获取城市名
 * 返回城市名（如"南京市"）或空字符串
 */
export async function getCityByLocation(
  AMap: AmapInstance,
  location: LatLng,
): Promise<string> {
  return new Promise((resolve) => {
    const geocoder = new AMap.Geocoder({
      city: "全国",
      radius: 1000,
    });
    geocoder.getAddress(
      [location.lng, location.lat],
      (status: string, result: { regeocode?: { addressComponent?: { city?: string | string[]; province?: string } } }) => {
        if (status === "complete" && result?.regeocode?.addressComponent) {
          const comp = result.regeocode.addressComponent;
          // city 可能是字符串或数组
          let city = comp.city;
          if (Array.isArray(city)) city = city[0] ?? "";
          if (typeof city !== "string") city = "";
          // 直辖市 city 可能为空，用 province
          if (!city && comp.province) {
            const prov = Array.isArray(comp.province) ? comp.province[0] ?? "" : comp.province;
            // 去掉"市"字（高德 Transfer 的 city 参数支持省名）
            resolve(prov?.replace(/省$/, "") ?? "");
          } else {
            resolve(city);
          }
        } else {
          resolve("");
        }
      },
    );
  });
}
