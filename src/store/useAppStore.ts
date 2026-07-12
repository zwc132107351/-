import { create } from "zustand";
import type {
  Accommodation,
  AccommodationType,
  CenterMode,
  Filters,
  Place,
  SortBy,
} from "@/types";
import { getStoredApiKey, setStoredApiKey, getStoredSecurityCode, setStoredSecurityCode } from "@/utils/amap";
import { calculateCentroid } from "@/utils/geo";

const DEFAULT_FILTERS: Filters = {
  types: ["hotel", "bnb"],
  priceRange: [0, 2000],
  ratingRange: [0, 5],
};

interface AppState {
  // API Key
  apiKey: string;
  securityCode: string;
  setApiKey: (key: string) => void;
  setSecurityCode: (code: string) => void;

  // 地点
  places: Place[];
  addPlace: (place: Place) => void;
  removePlace: (id: string) => void;
  clearPlaces: () => void;

  // 中心点
  centroid: { lng: number; lat: number } | null;
  recomputeCentroid: () => void;

  // 筛选
  filters: Filters;
  setFilters: (partial: Partial<Filters>) => void;
  toggleType: (type: AccommodationType) => void;

  // 结果
  accommodations: Accommodation[];
  setAccommodations: (list: Accommodation[]) => void;

  // 通勤计算状态
  commuting: boolean;
  setCommuting: (b: boolean) => void;

  // 居中方式（搜索时选择）
  centerMode: CenterMode;
  setCenterMode: (m: CenterMode) => void;

  // 排序
  sortBy: SortBy;
  setSortBy: (s: SortBy) => void;

  // 选中查看距离详情
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;

  // 选中查看路线详情
  routeDetail: { accId: string; placeIdx: number; mode: "driving" | "transit" | "walking" } | null;
  setRouteDetail: (r: { accId: string; placeIdx: number; mode: "driving" | "transit" | "walking" } | null) => void;

  // 搜索状态
  searching: boolean;
  setSearching: (b: boolean) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  apiKey: getStoredApiKey(),
  securityCode: getStoredSecurityCode(),
  setApiKey: (key) => {
    setStoredApiKey(key);
    set({ apiKey: key });
  },
  setSecurityCode: (code) => {
    setStoredSecurityCode(code);
    set({ securityCode: code });
  },

  places: [],
  addPlace: (place) => {
    const places = get().places;
    if (places.some((p) => p.id === place.id)) return;
    const newPlaces = [...places, place];
    set({ places: newPlaces });
    get().recomputeCentroid();
  },
  removePlace: (id) => {
    const newPlaces = get().places.filter((p) => p.id !== id);
    set({ places: newPlaces });
    get().recomputeCentroid();
  },
  clearPlaces: () => set({ places: [], centroid: null, accommodations: [] }),

  centroid: null,
  recomputeCentroid: () => {
    const { places } = get();
    const c = calculateCentroid(places.map((p) => p.location));
    set({ centroid: c });
  },

  filters: DEFAULT_FILTERS,
  setFilters: (partial) =>
    set({ filters: { ...get().filters, ...partial } }),
  toggleType: (type) => {
    const { types } = get().filters;
    const newTypes = types.includes(type)
      ? types.filter((t) => t !== type)
      : [...types, type];
    set({ filters: { ...get().filters, types: newTypes } });
  },

  accommodations: [],
  setAccommodations: (list) => set({ accommodations: list }),

  commuting: false,
  setCommuting: (b) => set({ commuting: b }),

  centerMode: "driving",
  setCenterMode: (m) => set({ centerMode: m, sortBy: m }),

  sortBy: "driving",
  setSortBy: (s) => set({ sortBy: s }),

  selectedId: null,
  setSelectedId: (id) => set({ selectedId: id }),

  routeDetail: null,
  setRouteDetail: (r) => set({ routeDetail: r }),

  searching: false,
  setSearching: (b) => set({ searching: b }),
}));
