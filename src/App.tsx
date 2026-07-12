import { useCallback, useState } from "react";
import { Header } from "@/components/Header";
import { PlaceFab } from "@/components/PlaceInput";
import { FilterPanel } from "@/components/FilterPanel";
import { MapView } from "@/components/MapView";
import { ResultList } from "@/components/ResultList";
import { DistanceMatrix } from "@/components/DistanceMatrix";
import { RouteDetail } from "@/components/RouteDetail";
import { useAppStore } from "@/store/useAppStore";
import { loadAmap, searchAccommodationsNearby } from "@/utils/amap";
import { haversineDistance, computeAccommodationDistances, calcAutoSearchRadius } from "@/utils/geo";
import { calcDrivingRoutes, calcTransitRoutes, calcWalkingRoutes, inferCity, getCityByLocation } from "@/utils/commute";
import type { Accommodation, RouteInfo } from "@/types";

export default function App() {
  const {
    apiKey,
    securityCode,
    places,
    centroid,
    filters,
    setAccommodations,
    setSearching,
    searching,
    selectedId,
    setCommuting,
    commuting,
    centerMode,
    setSortBy,
    accommodations,
  } = useAppStore();

  const [errorMsg, setErrorMsg] = useState("");

  // 通勤路线计算（内部函数，搜索成功后自动调用）
  const calcCommuteForAccommodations = useCallback(
    async (AMap: Awaited<ReturnType<typeof loadAmap>>, list: Accommodation[]) => {
      if (list.length === 0) return;
      setCommuting(true);
      try {
        // 限制最多计算前 6 个住宿，避免结果分散
        const limit = 6;
        const toCalc = list.slice(0, limit);
        // 先从地址推断城市名，失败则用逆地理编码
        let city = inferCity(places);
        if (!city) {
          city = await getCityByLocation(AMap, toCalc[0].location);
          console.info("[栖点] 地址未匹配到城市，逆地理编码结果:", city);
        }

        // 驾车始终计算
        const drivingPromises = toCalc.map((a) => calcDrivingRoutes(AMap, a.location, places));
        // 步行始终计算（不依赖城市名）
        const walkingPromises = toCalc.map((a) => calcWalkingRoutes(AMap, a.location, places));
        // 公交需要城市名，没识别到城市则跳过
        let transitResults: (RouteInfo | null)[][] = [];
        if (city.length > 0) {
          const transitPromises = toCalc.map((a) => calcTransitRoutes(AMap, a.location, places, city));
          transitResults = await Promise.all(transitPromises);
        }

        const [drivingResults, walkingResults] = await Promise.all([
          Promise.all(drivingPromises),
          Promise.all(walkingPromises),
        ]);

        // 把通勤路线合并回 accommodations
        const updated = list.map((a, idx) => {
          if (idx >= limit) return a;
          return {
            ...a,
            drivingRoutes: drivingResults[idx],
            walkingRoutes: walkingResults[idx],
            transitRoutes: transitResults.length > 0 ? transitResults[idx] : undefined,
          };
        });
        setAccommodations(updated);

        if (city.length === 0) {
          setErrorMsg("未识别到城市信息，公交方案未计算（驾车方案已正常显示）。公交规划需要城市名，可尝试添加带完整城市名的地点。");
        } else {
          console.info("[栖点] 公交计算使用城市:", city);
        }
      } catch (err) {
        console.error("通勤时间计算失败:", err);
        setErrorMsg("通勤时间计算失败，可能是高德路径规划服务未开通或配额不足");
      } finally {
        setCommuting(false);
      }
    },
    [places, setAccommodations, setCommuting],
  );

  const handleSearch = useCallback(async () => {
    if (!centroid || !apiKey || places.length < 2) return;
    setSearching(true);
    setErrorMsg("");
    try {
      const AMap = await loadAmap(apiKey, securityCode);
      // 多源搜索：以每个旅游地点为圆心，覆盖路网和公共交通可达范围
      // 避免几何中心点落在不可通行区域导致漏搜真正通勤最优的住宿
      const centers = places.map((p) => p.location);
      // 搜索半径根据地点分布自动计算（5-20km），用户无需手动调节
      const searchRadius = calcAutoSearchRadius(centers);
      console.info(`[栖点] 自动搜索半径: ${(searchRadius / 1000).toFixed(1)} km`);
      const raw = await searchAccommodationsNearby(
        AMap,
        centers,
        filters.types,
        searchRadius,
      );

      const list: Accommodation[] = raw
        .map((r) => {
          const { distances } = computeAccommodationDistances(r, places);
          return {
            ...r,
            distanceToCentroid: haversineDistance(r.location, centroid),
            distances,
          };
        })
        .filter((a) => {
          if (
            a.price !== undefined &&
            a.price > 0 &&
            (a.price < filters.priceRange[0] || a.price > filters.priceRange[1])
          )
            return false;
          if (a.rating !== undefined && a.rating > 0) {
            const [minR, maxR] = filters.ratingRange;
            if (a.rating < minR || a.rating > maxR) return false;
          }
          return true;
        });

      // 粗排：按到各地点直线距离的均衡度（max-min）升序
      // 注意不是用总和——总和最小会偏向某一侧聚集
      // 均衡度最小 = 到各地点距离最接近 = 真正的居中候选
      list.sort((a, b) => {
        const spreadA = (() => {
          const ds = a.distances.map((d) => d.distance);
          return Math.max(...ds) - Math.min(...ds);
        })();
        const spreadB = (() => {
          const ds = b.distances.map((d) => d.distance);
          return Math.max(...ds) - Math.min(...ds);
        })();
        return spreadA - spreadB;
      });

      // 只取前 6 个候选进入精排（真实路网+公交通勤计算）
      const topList = list.slice(0, 6);

      setAccommodations(topList);
      if (topList.length === 0) {
        setErrorMsg("未搜索到符合条件的住宿，可尝试调整筛选条件或增加旅游地点");
      } else {
          // 计算真实路网+公交通勤，按居中方式排序后即为推荐结果
          setSearching(false);
          await calcCommuteForAccommodations(AMap, topList);
          // 按当前居中方式排序（驾车/公交/步行）
          setSortBy(centerMode);
          return;
        }
    } catch (err) {
      console.error("搜索住宿失败:", err);
      const msg = err instanceof Error ? err.message : String(err);
      if (/BIND_USERKEY|USERKEY|INVALID_USER_KEY|userkey/i.test(msg)) {
        setErrorMsg("Key 或安全密钥无效，请检查是否填写正确（需「Web端 JS API」类型的 Key）");
      } else if (/BINDIP|bindip/i.test(msg)) {
        setErrorMsg("当前域名未被加白名单，请在高德控制台添加 localhost");
      } else if (/daily|quota|limit/i.test(msg)) {
        setErrorMsg("今日调用量已达上限，请明天再试或升级配额");
      } else {
        setErrorMsg(`搜索失败：${msg || "未知错误"}。常见原因：未配置安全密钥、Key 类型错误、或域名未加白名单`);
      }
      setAccommodations([]);
    } finally {
      setSearching(false);
    }
  }, [apiKey, securityCode, centroid, places, filters, setAccommodations, setSearching, calcCommuteForAccommodations, centerMode, setSortBy]);

  return (
    <div className="mx-auto flex h-screen w-full max-w-[420px] flex-col bg-ink-50 shadow-lg">
      <Header />

      <main className="flex flex-1 flex-col overflow-hidden">
        {/* 筛选条件（横排两行） */}
        <section className="border-b border-ink-200/60 px-3 py-2">
          <FilterPanel onSearch={handleSearch} />
        </section>

        {/* 地图（占大部分空间，内含悬浮加号按钮） */}
        <section className="relative min-h-[200px] flex-1 p-2">
          <MapView />
          <PlaceFab />
        </section>

        {/* 结果列表（有结果时显示，固定高度内部滚动） */}
        {accommodations.length > 0 && (
          <section className="h-[220px] shrink-0 border-t border-ink-200/60 px-2 pb-2">
            <ResultList />
          </section>
        )}
      </main>

      {selectedId && <DistanceMatrix />}

      {/* 路线详情弹窗 */}
      <RouteDetail />

      {/* 错误提示 */}
      {errorMsg && !searching && (
        <div className="fixed bottom-4 left-1/2 w-[calc(100%-1.5rem)] max-w-[400px] -translate-x-1/2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800 shadow-cardHover animate-fadeInUp">
          {errorMsg}
        </div>
      )}

      {/* 状态提示 */}
      {searching && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-moss-700 px-4 py-2 text-sm font-500 text-ink-50 shadow-cardHover">
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 animate-spin rounded-full border-2 border-ink-50/40 border-t-ink-50" />
            正在搜索周边住宿...
          </div>
        </div>
      )}
      {commuting && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-moss-700 px-4 py-2 text-sm font-500 text-ink-50 shadow-cardHover">
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 animate-spin rounded-full border-2 border-ink-50/40 border-t-ink-50" />
            正在计算通勤时间...
          </div>
        </div>
      )}
    </div>
  );
}
