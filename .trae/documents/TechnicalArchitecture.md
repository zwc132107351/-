# 栖点 · 旅游住宿选址助手 — 技术架构文档

## 1. 架构设计

```mermaid
flowchart TD
    subgraph Frontend["前端层 (React + Vite)"]
        UI["UI组件层"]
        Logic["业务逻辑层"]
        State["状态管理"]
    end

    subgraph External["外部服务"]
        AmapJS["高德地图 JS API 2.0"]
        AmapPOI["高德POI搜索服务"]
        AmapGeo["高德地理编码服务"]
    end

    UI --> Logic
    Logic --> State
    Logic --> AmapJS
    Logic --> AmapPOI
    Logic --> AmapGeo
    AmapJS --> AmapPOI
```

## 2. 技术说明
- **前端框架**：React@18 + TypeScript
- **构建工具**：Vite@5
- **样式方案**：TailwindCSS@3
- **地图服务**：高德地图 JS API 2.0（通过 `@amap/amap-jsapi-loader` 加载）
- **字体**：Google Fonts（Fraunces + Outfit）
- **图标**：Lucide React
- **后端**：无（纯前端应用）
- **数据库**：无（所有数据运行时计算，不持久化）

## 3. 路由定义

| 路由 | 用途 |
|------|------|
| `/` | 选址工作台（单页应用，无额外路由） |

## 4. 高德地图 API 使用说明

### 4.1 API 加载
- 使用 `@amap/amap-jsapi-loader` 动态加载高德 JS API
- 用户在界面输入框填入自己的 Web JS API Key
- Key 存储在 localStorage 中，下次访问自动读取

### 4.2 核心 API 调用

| 功能 | 高德API | 说明 |
|------|---------|------|
| 地点搜索 | `AMap.PlaceSearch` | 关键词搜索POI，获取经纬度 |
| 地理编码 | `AMap.Geocoder` | 地址转坐标（备用） |
| POI周边搜索 | `AMap.PlaceSearch.searchNearBy` | 在中心点周边搜索住宿 |
| 距离测量 | `AMap.GeometryUtil.distance` | 计算两点间直线距离 |
| 地图标记 | `AMap.Marker` + `AMap.Circle` | 展示地点、中心点、搜索半径 |

### 4.3 住宿搜索类型映射

| 用户选择 | 高德POI类型编码 |
|---------|----------------|
| 酒店 | `100000`(住宿服务) |
| 民宿 | 关键词"民宿" + 类型`100000` |
| 小区 | 类型`120300`(住宅小区) |

## 5. 核心算法：几何中心点计算

```typescript
// 计算多个经纬度坐标的几何中心点
function calculateCentroid(points: { lng: number; lat: number }[]): { lng: number; lat: number } {
  const total = points.length;
  const sum = points.reduce(
    (acc, p) => ({ lng: acc.lng + p.lng, lat: acc.lat + p.lat }),
    { lng: 0, lat: 0 }
  );
  return { lng: sum.lng / total, lat: sum.lat / total };
}
```

## 6. 状态管理

使用 React Context + useReducer 管理全局状态：

```typescript
interface AppState {
  apiKey: string;
  places: Place[];           // 用户添加的旅游地点
  centroid: LatLng | null;   // 几何中心点
  filters: {
    types: AccommodationType[];  // 住宿类型
    priceRange: [number, number]; // 价格区间
    searchRadius: number;         // 搜索半径(米)
    minRating: number;            // 最低评分
  };
  accommodations: Accommodation[]; // 搜索结果
  selectedAccommodation: Accommodation | null; // 选中的住宿（查看距离详情）
}
```

## 7. 项目结构

```
hotel-finder/
├── index.html
├── package.json
├── vite.config.ts
├── tailwind.config.js
├── tsconfig.json
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── index.css
│   ├── types/
│   │   └── index.ts              # 类型定义
│   ├── context/
│   │   └── AppContext.tsx        # 全局状态管理
│   ├── hooks/
│   │   ├── useAmap.ts            # 高德地图初始化
│   │   └── useAccommodation.ts   # 住宿搜索逻辑
│   ├── utils/
│   │   ├── geo.ts                # 地理计算(中心点、距离)
│   │   └── amap.ts               # 高德API封装
│   └── components/
│       ├── Header.tsx            # 顶部标题栏
│       ├── PlaceInput.tsx        # 地点输入与列表
│       ├── FilterPanel.tsx       # 筛选控制面板
│       ├── MapView.tsx           # 地图展示
│       ├── ResultList.tsx        # 住宿结果列表
│       ├── AccommodationCard.tsx # 单个住宿卡片
│       └── DistanceMatrix.tsx    # 距离详情弹层
```
