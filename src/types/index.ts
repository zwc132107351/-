// 基础经纬度类型
export interface LatLng {
  lng: number;
  lat: number;
}

// 旅游地点
export interface Place {
  id: string;
  name: string;
  address?: string;
  location: LatLng;
}

// 住宿类型
export type AccommodationType = "hotel" | "bnb" | "community";

// 路线信息（从 commute.ts 导入会有循环依赖，这里独立定义）
export interface RouteInfo {
  time: number; // 总时间(秒)
  distance: number; // 总距离(米)
  steps: { instruction: string; distance: number; time: number }[];
  mode: "driving" | "transit" | "walking";
  path: [number, number][]; // 路线坐标点 [[lng, lat], ...]
}

// 住宿信息
export interface Accommodation {
  id: string;
  name: string;
  type: AccommodationType;
  address: string;
  location: LatLng;
  rating?: number;
  price?: number;
  tel?: string;
  distanceToCentroid: number; // 距中心点直线距离(米)
  distances: PlaceDistance[]; // 到各地点距离详情
  photos?: string[];
  // 通勤路线（计算后填充），索引对应 distances
  drivingRoutes?: (RouteInfo | null)[]; // 到各地点的驾车路线
  transitRoutes?: (RouteInfo | null)[]; // 到各地点的公交路线
  walkingRoutes?: (RouteInfo | null)[]; // 到各地点的步行路线
}

// 住宿到某地点的距离
export interface PlaceDistance {
  placeId: string;
  placeName: string;
  distance: number; // 直线距离(米)
}

// 筛选条件
export interface Filters {
  types: AccommodationType[];
  priceRange: [number, number];
  ratingRange: [number, number]; // [最低评分, 最高评分]
}

// POI 搜索建议项
export interface PlaceSuggestion {
  id: string;
  name: string;
  address?: string;
  location: LatLng;
}

// 排序方式
export type SortBy = "rating" | "price" | "driving" | "transit" | "walking";

// 居中方式（搜索时选择）
export type CenterMode = "driving" | "transit" | "walking";

// 高德地图实例类型（简化）
export interface AmapInstance {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Map: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Marker: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Circle: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  PlaceSearch: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Geocoder: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  GeometryUtil: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  InfoWindow: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  LngLat: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}
