"use client";

import { useState } from "react";
import Map, { AssetPin } from "../components/map";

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

const STATE_LABELS: Record<string, string> = {
  LEASED:      "Arrendado",
  VACANT:      "Vago",
  OCCUPIED:    "Ocupado",
  BAILMENT:    "Comodato",
  CEDED:       "Cedido",
  LITIGATION:  "Litigioso",
  CONDITIONED: "Condicionado",
  CPCV:        "CPCV",
  NEW_PROJECT: "Novo Projeto",
  OPEN_SPACE:  "Espaço Aberto",
};

export default function MapClient({ assets = [] }: { assets: AssetPin[] }) {
  const [selectedAsset, setSelectedAsset] = useState<AssetPin | null>(null);
  const [activeFilters, setActiveFilters] = useState<Set<string>>(new Set());

  const pulseColor = selectedAsset
    ? (STATE_COLORS[selectedAsset.state] ?? "#4ade80")
    : null;

  const toggleFilter = (state: string) => {
    setActiveFilters((prev) => {
      const next = new Set(prev);
      if (next.has(state)) {
        next.delete(state);
      } else {
        next.add(state);
      }
      return next;
    });
  };

  const stateCounts = assets.reduce((acc, a) => {
    acc[a.state] = (acc[a.state] ?? 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const allStates = Object.keys(stateCounts);

  const filteredAssets =
    activeFilters.size === 0 || activeFilters.size === allStates.length
      ? assets
      : assets.filter((a) => activeFilters.has(a.state));

  return (
    <div className="flex h-full w-full overflow-hidden bg-white font-sans">

      {/* Sidebar */}
      <aside className="relative w-56 shrink-0 border-r border-neutral-100 overflow-y-auto p-4 flex flex-col gap-6 bg-white">

        {/* Beam — always visible, color reacts to selected asset */}
        <div className="absolute top-0 right-0 w-[2px] h-full bg-emerald-500/10">
          <div
            style={{
              position: "absolute",
              top: "-120px",
              left: 0,
              width: "100%",
              height: "120px",
              background: `linear-gradient(180deg, transparent 0%, ${"#22c55e"} 40%, ${"#86efac"} 55%, ${"#22c55e"} 70%, transparent 100%)`,
              filter: "blur(1px)",
              animation: "sidebar-beam-travel 3s linear infinite",
              transition: "background 0.6s ease",
            }}
          />
        </div>

        <div>
          <p className="text-[11px] text-neutral-400 uppercase tracking-wider mb-1">
            Total de Ativos
          </p>
          <p className="text-2xl font-semibold text-neutral-900 tracking-tight">
            {assets.length}
          </p>
        </div>

        <div>
          <p className="text-[11px] text-neutral-400 uppercase tracking-wider mb-3">
            Distribuição por Estado
          </p>
          <div className="flex flex-col gap-1.5">
            {Object.entries(stateCounts)
              .sort((a, b) => b[1] - a[1])
              .map(([state, count]) => {
                const isActive = activeFilters.has(state);
                const color = STATE_COLORS[state] ?? "#6b7280";
                return (
                  <button
                    key={state}
                    onClick={() => toggleFilter(state)}
                    className="flex items-center gap-2 group w-full text-left rounded-lg px-2.5 py-2 transition-all"
                    style={{
                      background: isActive ? `${color}15` : "transparent",
                      outline: isActive ? `1px solid ${color}60` : "1px solid transparent",
                    }}
                  >
                    <div
                      className="w-2 h-2 rounded-full shrink-0 transition-transform"
                      style={{
                        background: color,
                        transform: isActive ? "scale(1.3)" : "scale(1)",
                      }}
                    />
                    <span
                      className="text-[12px] flex-1 truncate transition-colors"
                      style={{ color: isActive ? color : "#525252" }}
                    >
                      {STATE_LABELS[state] ?? state}
                    </span>
                    <span
                      className="text-[12px] font-semibold px-1.5 py-0.5 rounded transition-colors"
                      style={{
                        color: isActive ? color : "#171717",
                        background: isActive ? `${color}20` : "#f5f5f5",
                      }}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
          </div>
        </div>
      </aside>

      {/* Map Container */}
      <div className="flex-1 relative bg-neutral-100 overflow-hidden">

        {pulseColor && (
          <>
            <div
              className="absolute inset-0 z-[2] pointer-events-none animate-sync-pulse-1"
              style={{ boxShadow: `inset 0 0 50px ${pulseColor}`, transition: "box-shadow 0.6s ease" }}
            />
            <div
              className="absolute inset-0 z-[2] pointer-events-none border-[1.5px] animate-sync-pulse-2"
              style={{ borderColor: pulseColor, transition: "border-color 0.6s ease" }}
            />
          </>
        )}

        <Map
          assets={filteredAssets}
          className="w-full h-full"
          zoom={9}
          center={[-8.6, 41.15]}
          onSelect={setSelectedAsset}
        />
      </div>

      <style>{`
        @keyframes sidebar-beam-travel { 
          0% { transform: translateY(0); } 
          100% { transform: translateY(calc(100vh + 140px)); } 
        }

        @keyframes sync-pulse-1 {
          0% { opacity: 0.15; }
          22% { opacity: 0.85; }
          77% { opacity: 0.15; }
          100% { opacity: 0.15; }
        }

        @keyframes sync-pulse-2 {
          0% { opacity: 0.08; border-width: 1.2px; }
          22% { opacity: 0.40; border-width: 3.7px; }
          77% { opacity: 0.08; border-width: 1.2px; }
          100% { opacity: 0.08; border-width: 1.2px; }
        }

        .animate-sync-pulse-1 {
          animation: sync-pulse-1 1.25s ease-in-out infinite;
        }

        .animate-sync-pulse-2 {
          animation: sync-pulse-2 1.25s ease-in-out infinite;
          animation-delay: 0.08s;
        }
      `}</style>
    </div>
  );
}
