import { useState, useRef, useEffect, useCallback } from "react";
import { Search, MapPin, X, Plus, Trash2, Stethoscope, ChevronUp } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { loadAmap, searchPlaceSuggestions } from "@/utils/amap";
import type { PlaceSuggestion } from "@/types";

/**
 * 悬浮加号按钮 + 点击弹出的地点编辑弹窗
 */
export function PlaceFab() {
  const places = useAppStore((s) => s.places);
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="absolute bottom-3 right-3 z-20 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500 text-white shadow-cardHover transition-all hover:bg-amber-600 hover:scale-105 active:scale-95"
        aria-label="编辑旅游地点"
      >
        <Plus className="h-5 w-5" strokeWidth={2.5} />
        {places.length > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-moss-700 px-1 text-[10px] font-700 text-ink-50 ring-2 ring-ink-50">
            {places.length}
          </span>
        )}
      </button>
      {open && <PlaceDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function PlaceDialog({ onClose }: { onClose: () => void }) {
  const { places, addPlace, removePlace, clearPlaces, apiKey, securityCode } = useAppStore();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [searchStatus, setSearchStatus] = useState<string>("");
  const [searchError, setSearchError] = useState<string>("");
  const [rawResult, setRawResult] = useState<string>("");
  const [showDiag, setShowDiag] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleSearch = useCallback(
    async (keyword: string) => {
      if (!keyword.trim() || !apiKey) {
        setSuggestions([]);
        return;
      }
      setLoading(true);
      setSearchError("");
      setSearchStatus("");
      try {
        const AMap = await loadAmap(apiKey, securityCode);
        const { suggestions: results, status, error } = await searchPlaceSuggestions(
          AMap,
          keyword.trim(),
        );
        setSuggestions(results);
        setShowDropdown(true);
        setSearchStatus(status);
        if (error && results.length === 0) {
          setSearchError(error);
        }
      } catch (err) {
        setSuggestions([]);
        setSearchStatus("exception");
        setSearchError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
      }
    },
    [apiKey, securityCode],
  );

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!query.trim()) {
      setSuggestions([]);
      setShowDropdown(false);
      setSearchError("");
      setSearchStatus("");
      return;
    }
    debounceRef.current = setTimeout(() => handleSearch(query), 350);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, handleSearch]);

  const handleSelect = (s: PlaceSuggestion) => {
    addPlace({ id: s.id, name: s.name, address: s.address, location: s.location });
    setQuery("");
    setSuggestions([]);
    setShowDropdown(false);
    setSearchError("");
    setSearchStatus("");
  };

  const handleTestSearch = async () => {
    setShowDiag(true);
    setSearchError("");
    setRawResult("");
    setSearchStatus("测试中...");
    try {
      const AMap = await loadAmap(apiKey, securityCode);
      const { suggestions: results, status, error, rawResult: raw } = await searchPlaceSuggestions(
        AMap,
        "天安门",
      );
      setSearchStatus(`测试"天安门": ${status}，返回 ${results.length} 条`);
      if (error) setSearchError(error);
      if (raw) setRawResult(raw);
    } catch (err) {
      setSearchStatus("测试失败");
      setSearchError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-ink-900/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-[420px] flex-col rounded-t-2xl border border-ink-200 bg-ink-50 shadow-cardHover animate-fadeInUp"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 头部 */}
        <div className="flex items-center justify-between border-b border-ink-200/60 px-4 py-3">
          <h3 className="flex items-center gap-2 font-display text-base font-600 text-moss-700">
            <MapPin className="h-4 w-4" />
            旅游地点
            {places.length > 0 && (
              <span className="rounded-full bg-moss-100 px-2 py-0.5 text-xs font-500 text-moss-700">
                {places.length}
              </span>
            )}
          </h3>
          <div className="flex items-center gap-2">
            <button
              onClick={handleTestSearch}
              className="flex items-center gap-1 text-[11px] text-ink-500 transition-colors hover:text-amber-600"
              title="诊断搜索"
            >
              <Stethoscope className="h-3 w-3" />
              诊断
            </button>
            {places.length > 0 && (
              <button
                onClick={clearPlaces}
                className="flex items-center gap-1 text-[11px] text-ink-500 transition-colors hover:text-amber-600"
              >
                <Trash2 className="h-3 w-3" />
                清空
              </button>
            )}
            <button
              onClick={onClose}
              className="rounded-lg p-1 text-ink-500 transition-colors hover:bg-ink-200 hover:text-ink-800"
              aria-label="关闭"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 搜索框 */}
        <div className="relative border-b border-ink-200/60 px-4 py-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => suggestions.length > 0 && setShowDropdown(true)}
              placeholder="搜索景点、商圈、地址..."
              autoFocus
              className="w-full rounded-xl border border-ink-300 bg-ink-50 py-2.5 pl-9 pr-3 text-sm text-ink-900 outline-none transition-all placeholder:text-ink-500 focus:border-amber-400 focus:bg-white focus:shadow-glow"
            />
            {loading && (
              <div className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin rounded-full border-2 border-ink-300 border-t-amber-500" />
            )}
          </div>

          {showDropdown && suggestions.length > 0 && (
            <ul className="mt-1 max-h-48 overflow-auto rounded-xl border border-ink-200 bg-white py-1 shadow-cardHover scroll-thin">
              {suggestions.map((s) => (
                <li key={s.id}>
                  <button
                    onClick={() => handleSelect(s)}
                    className="flex w-full items-start gap-2 px-3 py-2 text-left transition-colors hover:bg-amber-50"
                  >
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-moss-500" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-500 text-ink-900">{s.name}</div>
                      {s.address && (
                        <div className="truncate text-xs text-ink-600">{s.address}</div>
                      )}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {showDropdown && suggestions.length === 0 && !loading && query.trim() && (
            <div className="mt-1 rounded-xl border border-ink-200 bg-white px-3 py-3 text-center shadow-cardHover">
              <p className="text-xs text-ink-600">
                {searchError ? `搜索失败：${searchError}` : "未找到相关地点"}
              </p>
              <p className="mt-1 text-[10px] text-ink-500">
                回调状态：{searchStatus || "未知"}
              </p>
            </div>
          )}
        </div>

        {/* 地点列表 + 诊断 */}
        <div className="scroll-thin flex-1 overflow-y-auto px-4 py-3">
          {places.length === 0 ? (
            <div className="rounded-xl border border-dashed border-ink-300 bg-ink-50/50 px-4 py-6 text-center">
              <Plus className="mx-auto h-6 w-6 text-ink-400" />
              <p className="mt-2 text-xs text-ink-600">搜索并添加至少 2 个地点</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {places.map((p, idx) => (
                <li
                  key={p.id}
                  className="group flex items-center gap-2 rounded-lg border border-ink-200 bg-ink-50 px-3 py-2 transition-colors hover:border-amber-300 animate-fadeInUp"
                  style={{ animationDelay: `${idx * 40}ms` }}
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-moss-700 text-[10px] font-600 text-ink-50">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-500 text-ink-900">{p.name}</div>
                    {p.address && (
                      <div className="truncate text-xs text-ink-600">{p.address}</div>
                    )}
                  </div>
                  <button
                    onClick={() => removePlace(p.id)}
                    className="shrink-0 text-ink-400 transition-all hover:text-amber-600"
                    aria-label="删除地点"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {places.length === 1 && (
            <p className="mt-2 text-xs text-amber-600">再添加至少 1 个地点即可计算中心点</p>
          )}

          {showDiag && (
            <div className="mt-3 rounded-xl border border-ink-200 bg-ink-50 p-3 animate-fadeInUp">
              <button
                onClick={() => setShowDiag(false)}
                className="mb-2 flex w-full items-center justify-between text-xs font-600 text-ink-700"
              >
                <span>搜索诊断</span>
                <ChevronUp className="h-3 w-3" />
              </button>
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-ink-600">API Key</span>
                  <span className={apiKey ? "text-moss-600 font-500" : "text-amber-600 font-500"}>
                    {apiKey ? `已配置 (${apiKey.slice(0, 6)}...)` : "未配置"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-ink-600">安全密钥</span>
                  <span className={securityCode ? "text-moss-600 font-500" : "text-amber-600 font-500"}>
                    {securityCode ? "已配置" : "未配置 ← 搜索失败的主因"}
                  </span>
                </div>
                <div className="border-t border-ink-200 pt-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-ink-600">测试状态</span>
                    <span className="text-ink-900 font-500">{searchStatus || "未测试"}</span>
                  </div>
                  {searchError && (
                    <div className="mt-1.5 rounded-lg bg-amber-100/60 px-2 py-1.5 text-amber-800">
                      <div className="font-500">错误：</div>
                      <div className="mt-0.5 break-all">{searchError}</div>
                    </div>
                  )}
                  {rawResult && (
                    <pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-ink-900 p-2 text-[10px] leading-tight text-ink-100 scroll-thin whitespace-pre-wrap break-all">
                      {rawResult.slice(0, 1500)}
                    </pre>
                  )}
                </div>
                <button
                  onClick={handleTestSearch}
                  className="mt-2 w-full rounded-lg bg-moss-700 py-1.5 text-xs font-500 text-ink-50 hover:bg-moss-800"
                >
                  重新测试
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 底部完成按钮 */}
        <div className="border-t border-ink-200/60 p-3">
          <button
            onClick={onClose}
            className="w-full rounded-xl bg-moss-700 py-2.5 text-sm font-600 text-ink-50 transition-colors hover:bg-moss-800"
          >
            完成{places.length > 0 ? `（${places.length} 个地点）` : ""}
          </button>
        </div>
      </div>
    </div>
  );
}
