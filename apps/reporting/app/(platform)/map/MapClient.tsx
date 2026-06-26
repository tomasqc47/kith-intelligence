"use client";

import { useState } from "react";
import Map, { AssetPin } from "../components/map";

const STATE_COLORS: Record<string, string> = {
  LEASED:      "#4ade80",
  VACANT:      "#f43f5e",
  OCCUPIED:    "#a855f7",
  BAILMENT:    "#fb923c",
  CEDED:       "#c084fc",
  LITIGATION:  "#fb7185",
  CONDITIONED: "#34d399",
  CPCV:        "#f472b6",
  NEW_PROJECT: "#818cf8",
  OPEN_SPACE:  "#2dd4bf",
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

const PROPERTY_TYPE_LABELS: Record<string, string> = {
  SERVICES:             "Serviços",
  COMMERCIAL:           "Comercial",
  RESIDENTIAL:          "Residencial",
  INDUSTRIAL_LOGISTICS: "Industrial / Log.",
  HOSPITALITY:          "Hotelaria",
  LAND:                 "Terreno",
};

type FilterButtonProps = {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
  /** Optional dot color. Pass this for state filters; omit for property type filters to keep them neutral. */
  color?: string;
};

function FilterButton({ label, count, active, onClick, color }: FilterButtonProps) {
  const dotColor = color ? color : active ? "#a3a3a3" : "#d4d4d4";

  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2 w-full text-left rounded-lg px-2.5 py-2 transition-all"
      style={{
        background: active ? "#f5f5f5" : "transparent",
        outline: active ? "1px solid #d4d4d4" : "1px solid transparent",
      }}
    >
      <div
        className="w-2 h-2 rounded-full shrink-0 transition-transform"
        style={{
          background: dotColor,
          opacity: color && !active ? 0.55 : 1,
          transform: active ? "scale(1.3)" : "scale(1)",
        }}
      />
      <span
        className="text-[12px] flex-1 truncate transition-colors"
        style={{ color: active ? "#171717" : "#525252" }}
      >
        {label}
      </span>
      <span
        className="text-[12px] font-semibold px-1.5 py-0.5 rounded transition-colors"
        style={{
          color: active ? "#171717" : "#525252",
          background: active ? "#e5e5e5" : "#f5f5f5",
        }}
      >
        {count}
      </span>
    </button>
  );
}

export default function MapClient({ assets = [] }: { assets: AssetPin[] }) {
  const [selectedAsset, setSelectedAsset] = useState<AssetPin | null>(null);
  const [activeStateFilters, setActiveStateFilters] = useState<Set<string>>(new Set());
  const [activeTypeFilters, setActiveTypeFilters] = useState<Set<string>>(new Set());

  const pulseColor = selectedAsset
    ? (STATE_COLORS[selectedAsset.state] ?? "#4ade80")
    : null;

  const toggleStateFilter = (state: string) => {
    setActiveStateFilters((prev) => {
      const next = new Set(prev);
      next.has(state) ? next.delete(state) : next.add(state);
      return next;
    });
  };

  const toggleTypeFilter = (type: string) => {
    setActiveTypeFilters((prev) => {
      const next = new Set(prev);
      next.has(type) ? next.delete(type) : next.add(type);
      return next;
    });
  };

  const stateCounts = assets.reduce((acc, a) => {
    acc[a.state] = (acc[a.state] ?? 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const typeCounts = assets.reduce((acc, a) => {
    if (a.propertyType) acc[a.propertyType] = (acc[a.propertyType] ?? 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const allStates = Object.keys(stateCounts);
  const allTypes = Object.keys(typeCounts);

  const filteredAssets = assets.filter((a) => {
    const stateOk = activeStateFilters.size === 0 || activeStateFilters.size === allStates.length || activeStateFilters.has(a.state);
    const typeOk  = activeTypeFilters.size === 0  || activeTypeFilters.size === allTypes.length  || activeTypeFilters.has(a.propertyType);
    return stateOk && typeOk;
  });

  return (
    <div className="flex h-full w-full overflow-hidden bg-white font-sans">

      {/* Sidebar */}
      <aside className="relative w-56 shrink-0 border-r border-neutral-100 overflow-y-auto p-4 flex flex-col gap-6 bg-white">

        {/* Beam */}
        <div className="absolute top-0 right-0 w-[2px] h-full bg-emerald-500/10">
          <div
            style={{
              position: "absolute",
              top: "-120px",
              left: 0,
              width: "100%",
              height: "120px",
              background: `linear-gradient(180deg, transparent 0%, #22c55e 40%, #86efac 55%, #22c55e 70%, transparent 100%)`,
              filter: "blur(1px)",
              animation: "sidebar-beam-travel 3s linear infinite",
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

        {/* State filters — colored to match map pins / selection beam */}
        <div>
          <p className="text-[11px] text-neutral-400 uppercase tracking-wider mb-3">
            Distribuição por Estado
          </p>
          <div className="flex flex-col gap-1.5">
            {Object.entries(stateCounts)
              .sort((a, b) => b[1] - a[1])
              .map(([state, count]) => (
                <FilterButton
                  key={state}
                  label={STATE_LABELS[state] ?? state}
                  count={count}
                  active={activeStateFilters.has(state)}
                  onClick={() => toggleStateFilter(state)}
                  color={STATE_COLORS[state] ?? "#94a3b8"}
                />
              ))}
          </div>
        </div>

        {/* Divider */}
        <div className="h-px bg-neutral-200 -mx-4" />

        {/* Property type filters — intentionally neutral, no color coding */}
        <div>
          <p className="text-[11px] text-neutral-400 uppercase tracking-wider mb-3">
            Tipo de Imóvel
          </p>
          <div className="flex flex-col gap-1.5">
            {Object.entries(typeCounts)
              .sort((a, b) => b[1] - a[1])
              .map(([type, count]) => (
                <FilterButton
                  key={type}
                  label={PROPERTY_TYPE_LABELS[type] ?? type}
                  count={count}
                  active={activeTypeFilters.has(type)}
                  onClick={() => toggleTypeFilter(type)}
                />
              ))}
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
          0% { opacity: 0.15; } 22% { opacity: 0.85; } 77% { opacity: 0.15; } 100% { opacity: 0.15; }
        }
        @keyframes sync-pulse-2 {
          0% { opacity: 0.08; border-width: 1.2px; } 22% { opacity: 0.40; border-width: 3.7px; }
          77% { opacity: 0.08; border-width: 1.2px; } 100% { opacity: 0.08; border-width: 1.2px; }
        }
        .animate-sync-pulse-1 { animation: sync-pulse-1 1.25s ease-in-out infinite; }
        .animate-sync-pulse-2 { animation: sync-pulse-2 1.25s ease-in-out infinite; animation-delay: 0.08s; }
      `}</style>
    </div>
  );
}