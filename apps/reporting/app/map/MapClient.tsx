"use client";

import Map, { AssetPin } from "../components/map";
import KithLogo from "../components/kithLogo";
import { useRouter } from "next/navigation";
const STATE_COLORS: Record<string, string> = {
  LEASED: "#4ade80",
  VACANT: "#f43f5e",
  OCCUPIED: "#a855f7",
  BAILMENT: "#fb923c",
  CEDED: "#c084fc",
  LITIGATION: "#fb7185",
  CONDITIONED: "#34d399",
  CPCV: "#f472b6",
  NEW_PROJECT: "#818cf8",
  OPEN_SPACE: "#2dd4bf",
};

export default function MapClient({ assets = [] }: { assets: AssetPin[] }) {
  const router = useRouter();

  const stateCounts = assets.reduce((acc, a) => {
    acc[a.state] = (acc[a.state] ?? 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="flex flex-col h-screen bg-white font-sans">

      {/* Nav */}
      <header className="relative flex items-center gap-2.5 px-5 py-3 bg-white shrink-0">
        <div className="absolute bottom-0 left-0 right-0 h-[1.5px] overflow-hidden pointer-events-none">
          <div
            className="absolute inset-0"
            style={{ background: "rgba(74,222,128,0.35)" }}
          />
        </div>

        <div className="flex items-center gap-2">
          <KithLogo size={28} />
          <span className="text-[13px] tracking-tight">
            <span className="font-semibold text-neutral-900">Kith</span>{" "}
            <span className="text-green-700 font-semibold">Intelligence</span>
          </span>
        </div>

        <div className="w-px h-3 bg-neutral-200" />

        <nav className="flex gap-0.5 bg-neutral-100 p-0.5 rounded-[10px]">
          {[
            { label: "Dashboard", path: "/" },
            { label: "AI", path: "/" },
            { label: "Map", path: "/map" },
          ].map((tab) => (
            <button
              key={tab.label}
              onClick={() => router.push(tab.path)}
              className={`px-3 py-1 rounded-[7px] text-[12px] transition-all ${
                tab.label === "Map"
                  ? "bg-white text-neutral-900 font-medium shadow-sm"
                  : "text-neutral-400 hover:text-neutral-600"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Content */}
      <div className="flex flex-1 overflow-hidden">

        {/* Sidebar */}
        <div className="w-56 shrink-0 border-r border-neutral-100 overflow-y-auto p-4 flex flex-col gap-4">
          <div>
            <p className="text-[11px] text-neutral-400 uppercase tracking-wider mb-2">
              Total Assets
            </p>
            <p className="text-2xl font-semibold text-neutral-900">
              {assets.length}
            </p>
          </div>

          <div>
            <p className="text-[11px] text-neutral-400 uppercase tracking-wider mb-2">
              By State
            </p>
            <div className="flex flex-col gap-1.5">
              {Object.entries(stateCounts)
                .sort((a, b) => b[1] - a[1])
                .map(([state, count]) => (
                  <div key={state} className="flex items-center gap-2">
                    <div
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ background: STATE_COLORS[state] ?? "#6b7280" }}
                    />
                    <span className="text-[12px] text-neutral-600 flex-1 truncate">
                      {state}
                    </span>
                    <span className="text-[12px] font-medium text-neutral-900">
                      {count}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </div>

        {/* Map */}
        <Map
          assets={assets}
          className="flex-1"
          zoom={9}
          center={[-8.6, 41.15]}
        />
      </div>
    </div>
  );
}