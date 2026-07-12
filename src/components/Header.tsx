import { useState } from "react";
import { Key, Compass, ShieldAlert, ExternalLink } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";

export function Header() {
  const { apiKey, securityCode, setApiKey, setSecurityCode, places, accommodations } = useAppStore();
  const [showConfig, setShowConfig] = useState(!apiKey);
  const [keyDraft, setKeyDraft] = useState(apiKey);
  const [secDraft, setSecDraft] = useState(securityCode);

  const handleSave = () => {
    setApiKey(keyDraft.trim());
    setSecurityCode(secDraft.trim());
    setShowConfig(false);
  };

  const missingSec = apiKey && !securityCode;

  return (
    <header className="border-b border-ink-200/60 bg-ink-100/80 backdrop-blur-md">
      <div className="flex items-center justify-between px-3 py-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-moss-700 text-ink-50 shadow-card">
            <Compass className="h-4 w-4" strokeWidth={2.2} />
          </div>
          <div className="leading-tight">
            <h1 className="font-display text-lg font-600 text-moss-700">
              栖点
            </h1>
            <p className="text-[10px] text-ink-500">
              {places.length} 地点 · {accommodations.length} 住宿
            </p>
          </div>
        </div>

        <button
          onClick={() => setShowConfig((s) => !s)}
          className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-500 transition-colors ${
            missingSec
              ? "border-amber-400 bg-amber-50 text-amber-700"
              : "border-ink-300 bg-ink-50 text-ink-700"
          }`}
        >
          {missingSec ? <ShieldAlert className="h-3 w-3" /> : <Key className="h-3 w-3" />}
          {missingSec ? "需配置" : apiKey ? "Key" : "配置"}
        </button>
      </div>

      {showConfig && (
        <div className="border-t border-ink-200/60 bg-amber-50/60 px-3 py-3 animate-fadeInUp">
          <div className="flex flex-col gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-500 text-ink-700">
                Web JS API Key
              </label>
              <input
                type="text"
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
                placeholder="「Web端 JS API」Key"
                className="w-full rounded-lg border border-ink-300 bg-white px-2.5 py-1.5 text-xs text-ink-900 outline-none focus:border-amber-400 focus:shadow-glow"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-500 text-ink-700">
                安全密钥（securityJsCode）
              </label>
              <input
                type="text"
                value={secDraft}
                onChange={(e) => setSecDraft(e.target.value)}
                placeholder="JS API 2.0 必填"
                className="w-full rounded-lg border border-ink-300 bg-white px-2.5 py-1.5 text-xs text-ink-900 outline-none focus:border-amber-400 focus:shadow-glow"
              />
            </div>

            {missingSec && (
              <div className="flex items-start gap-1.5 rounded-lg border border-amber-300 bg-amber-100/60 px-2 py-1.5 text-[11px] text-amber-800">
                <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0" />
                <div>
                  <p className="font-600">未配置安全密钥，搜索功能将无法使用。</p>
                  <p className="mt-0.5">
                    高德控制台 → 应用管理 → 找到「安全密钥」
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                onClick={handleSave}
                className="rounded-lg bg-moss-700 px-3 py-1.5 text-xs font-500 text-ink-50"
              >
                保存
              </button>
              <a
                href="https://lbs.amap.com/dev/key/app"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-[11px] text-amber-600 underline-offset-2 hover:underline"
              >
                申请 <ExternalLink className="h-3 w-3" />
              </a>
              <span className="text-[10px] text-ink-500">* 保存后需刷新页面</span>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
