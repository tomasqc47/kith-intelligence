"use client";

import { useState } from "react";

const TABS = [
  {
    label: "Geral",
    embedUrl: "https://app.powerbi.com/reportEmbed?reportId=1",
  },
  {
    label: "Ativos",
    embedUrl: "https://app.powerbi.com/reportEmbed?reportId=2",
  },
  {
    label: "Financeiro",
    embedUrl: "https://app.powerbi.com/reportEmbed?reportId=3",
  },
  {
    label: "Centros de Custo",
    embedUrl: "https://app.powerbi.com/reportEmbed?reportId=4",
  },
];

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState(0);

  return (
    <div className="flex h-full w-full overflow-hidden">
      
      {/* Sidebar with Animated Beam Border */}
      <aside className="relative w-48 shrink-0 flex flex-col pt-4 px-3 gap-1 bg-white">
        {/* Animated Border Layer */}
        <div className="absolute top-0 right-0 w-[1px] h-full bg-emerald-500/10">
            <div
                style={{
                    position: "absolute",
                    top: "-120px",
                    left: 0,
                    width: "100%",
                    height: "120px",
                    background: "linear-gradient(180deg, transparent 0%, #22c55e 40%, #86efac 55%, #22c55e 70%, transparent 100%)",
                    filter: "blur(1px)",
                    animation: "sidebar-beam-travel 3s linear infinite",
                }}
            />
        </div>

        {TABS.map((tab, i) => {
          const isActive = activeTab === i;
          
          return (
            <button
              key={tab.label}
              onClick={() => setActiveTab(i)}
              className={`group relative w-full text-left px-3 py-2 rounded-[8px] text-[13px] transition-all flex items-center gap-2.5 ${
                isActive
                  ? "bg-neutral-100 text-neutral-900 font-medium"
                  : "text-neutral-400 hover:text-neutral-600 hover:bg-neutral-50"
              }`}
            >
              <span 
                className={`w-1.5 h-1.5 rounded-full bg-green-500 transition-opacity duration-200 ${
                  isActive ? "opacity-100" : "opacity-0"
                }`} 
              />
              {tab.label}
            </button>
          );
        })}
      </aside>

      <main className="flex-1 bg-neutral-50 overflow-hidden">
        {TABS.map((tab, i) => (
          <iframe
            key={tab.label}
            src={tab.embedUrl}
            className="w-full h-full border-0"
            style={{
              display: activeTab === i ? "block" : "none",
            }}
            title={tab.label}
            loading="lazy" 
            allowFullScreen={true}
          />
        ))}
      </main>

      <style>{`
        @keyframes sidebar-beam-travel { 
            0% { transform: translateY(0); } 
            100% { transform: translateY(calc(100vh + 120px)); } 
        }
      `}</style>
    </div>
  );
}