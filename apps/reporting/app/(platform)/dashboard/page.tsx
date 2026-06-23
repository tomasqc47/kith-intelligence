"use client";
import { useState } from "react";

const BASE_URL = "https://app.powerbi.com/view?r=eyJrIjoiNDRlNGE0ODAtMzI4Ni00MzJkLThkNTgtOTZiMWUzOTEyY2JhIiwidCI6ImU4ZmYyOWJmLWI3OTYtNGIyNy05MWUxLTI4Nzg0ZGYxNjE1MSIsImMiOjh9";

const TABS = [
  { label: "Geral",         page: "6837bdce223d0c39e70c" },
  { label: "Financeiro",    page: "cc7ff38600d8e861501a" },
  { label: "Rendas",        page: "b6d85426dcbb5e31dd40" },
  { label: "Detalhe Ativo", page: "ba243cd0e1b1297253bd" },
  { label: "Avaliações",    page: "87bb2d486d8002a73200" },
];

const SHARED_CSS = `
  .sh-page { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f5f6fa; color: #1a1d2e; font-size: 13px; height: 100%; overflow-y: auto; padding: 18px 20px 24px; box-sizing: border-box; }
  .sh-page-header { display:flex; align-items:flex-start; justify-content:space-between; margin-bottom:14px; }
  .sh-page-title { font-size:15px; font-weight:600; letter-spacing:-.01em; }
  .sh-page-sub { font-size:10.5px; color:#9ca3af; margin-top:2px; }
  .sh-header-pills { display:flex; align-items:center; gap:6px; }
  .sh-hpill { background:#fff; border:1px solid #e8eaef; border-radius:6px; padding:4px 10px; font-size:10.5px; color:#6b7280; display:flex; align-items:center; gap:4px; }
  .sh-hpill .dot { width:5px; height:5px; border-radius:50%; background:#10b981; }
  .sh-kpi-row { display:grid; gap:10px; margin-bottom:12px; }
  .sh-kpi-row.c5 { grid-template-columns:repeat(5,1fr); }
  .sh-kpi-row.c4 { grid-template-columns:repeat(4,1fr); }
  .sh-kpi-row.c3 { grid-template-columns:repeat(3,1fr); }
  .sh-kpi { background:#fff; border:1px solid #e8eaef; border-radius:10px; padding:12px 14px 10px; position:relative; overflow:hidden; }
  .sh-kpi::before { content:''; position:absolute; top:0; left:0; right:0; height:3px; border-radius:10px 10px 0 0; }
  .sh-kpi.green::before { background:#10b981; }
  .sh-kpi.blue::before { background:#3b82f6; }
  .sh-kpi.red::before { background:#ef4444; }
  .sh-kpi.amber::before { background:#f59e0b; }
  .sh-kpi.purple::before { background:#8b5cf6; }
  .sh-kpi-lbl { font-size:9.5px; font-weight:500; text-transform:uppercase; letter-spacing:.06em; color:#9ca3af; margin-bottom:5px; }
  .sh-kpi-val { font-size:22px; font-weight:700; letter-spacing:-.02em; line-height:1; }
  .sh-kpi-val sup { font-size:11px; font-weight:600; vertical-align:super; }
  .sh-kpi-foot { margin-top:6px; display:flex; align-items:center; gap:4px; }
  .sh-badge { font-size:9.5px; font-weight:600; padding:1px 5px; border-radius:4px; }
  .sh-badge.up { background:#d1fae5; color:#059669; }
  .sh-badge.down { background:#fee2e2; color:#dc2626; }
  .sh-badge.neu { background:#dbeafe; color:#2563eb; }
  .sh-badge.warn { background:#fef3c7; color:#d97706; }
  .sh-ctx { font-size:9.5px; color:#9ca3af; }
  .sh-grid2 { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px; }
  .sh-grid3 { display:grid; grid-template-columns:1fr 1fr 1fr; gap:10px; margin-bottom:10px; }
  .sh-grid13 { display:grid; grid-template-columns:1.5fr 1fr; gap:10px; margin-bottom:10px; }
  .sh-grid31 { display:grid; grid-template-columns:1fr 1.5fr; gap:10px; margin-bottom:10px; }
  .sh-card { background:#fff; border:1px solid #e8eaef; border-radius:10px; overflow:hidden; }
  .sh-card-head { display:flex; align-items:center; justify-content:space-between; padding:10px 14px 8px; border-bottom:1px solid #e8eaef; }
  .sh-card-title { font-size:11.5px; font-weight:600; }
  .sh-card-sub { font-size:9.5px; color:#9ca3af; margin-top:1px; }
  .sh-card-body { padding:12px 14px; }
  .sh-tag { font-size:9.5px; padding:2px 7px; border-radius:4px; font-weight:600; }
  .sh-tag.green { background:#d1fae5; color:#059669; }
  .sh-tag.blue { background:#dbeafe; color:#2563eb; }
  .sh-tag.red { background:#fee2e2; color:#dc2626; }
  .sh-tag.amber { background:#fef3c7; color:#d97706; }
  .sh-tag.purple { background:#ede9fe; color:#7c3aed; }
  .sh-tag.gray { background:#f3f4f6; color:#6b7280; }
  .sh-tbl { width:100%; border-collapse:collapse; }
  .sh-tbl th { font-size:9px; font-weight:600; text-transform:uppercase; letter-spacing:.05em; color:#9ca3af; padding:5px 14px; text-align:left; border-bottom:1px solid #e8eaef; }
  .sh-tbl td { padding:7px 14px; font-size:11px; border-bottom:1px solid #e8eaef; color:#1a1d2e; }
  .sh-tbl tr:last-child td { border-bottom:none; }
  .sh-tbl tr:hover td { background:#fafafa; }
  .fw6 { font-weight:600; }
  .muted { color:#9ca3af; }
  .pos { color:#059669; font-weight:600; }
  .neg { color:#dc2626; font-weight:600; }
  .sh-bar-row { display:flex; align-items:center; gap:8px; margin-bottom:7px; }
  .sh-bar-lbl { width:100px; font-size:10px; color:#6b7280; text-align:right; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .sh-bar-track { flex:1; height:6px; background:#f0f0f5; border-radius:99px; overflow:hidden; }
  .sh-bar-fill { height:100%; border-radius:99px; }
  .sh-bar-num { width:36px; font-size:10px; font-weight:600; text-align:right; }
  .sh-wf-row { display:flex; justify-content:space-between; align-items:center; padding:5px 0; border-bottom:1px solid #f0f0f5; font-size:11px; }
  .sh-wf-row:last-child { border-bottom:none; }
  .sh-wf-row.total { font-weight:700; border-top:1.5px solid #e8eaef; padding-top:7px; }
  .sh-wf-lbl { color:#6b7280; }
  .sh-wf-row.total .sh-wf-lbl { color:#1a1d2e; }
  .sh-gauge-strip { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; padding:12px 14px; }
  .sh-gauge-lbl { font-size:9.5px; color:#9ca3af; margin-bottom:3px; }
  .sh-gauge-val { font-size:18px; font-weight:700; letter-spacing:-.02em; line-height:1; margin-bottom:4px; }
  .sh-gauge-bar { height:4px; background:#f0f0f5; border-radius:99px; overflow:hidden; margin-bottom:3px; }
  .sh-gauge-fill { height:100%; border-radius:99px; }
  .sh-gauge-sub { font-size:9.5px; color:#9ca3af; }
  .sh-spark-body { padding:12px 14px; }
  .sh-spark-big { font-size:20px; font-weight:700; letter-spacing:-.02em; }
  .sh-spark-sub { font-size:10px; color:#9ca3af; margin-top:2px; margin-bottom:10px; }
  .sh-month-labels { display:flex; justify-content:space-between; font-size:9px; color:#9ca3af; margin-top:4px; }
  .sh-activity-item { display:flex; align-items:flex-start; gap:9px; padding:8px 14px; border-bottom:1px solid #f0f0f5; }
  .sh-activity-item:last-child { border-bottom:none; }
  .sh-act-dot { width:6px; height:6px; border-radius:50%; margin-top:3px; flex-shrink:0; }
  .sh-act-title { font-size:11.5px; font-weight:500; }
  .sh-act-sub { font-size:10px; color:#9ca3af; }
  .sh-legend-item { display:flex; align-items:center; justify-content:space-between; padding:5px 0; border-bottom:1px solid #f0f0f5; }
  .sh-legend-item:last-child { border-bottom:none; }
  .sh-legend-left { display:flex; align-items:center; gap:7px; }
  .sh-legend-dot { width:8px; height:8px; border-radius:2px; }
  .sh-legend-name { font-size:11px; color:#6b7280; }
  .sh-legend-val { font-size:11px; font-weight:600; }
  .sh-legend-pct { font-size:9.5px; color:#9ca3af; margin-left:3px; }
  .sh-map { margin:12px 14px; height:140px; border-radius:8px; background:linear-gradient(135deg,#e8f5e9,#e3f2fd,#ede7f6); position:relative; overflow:hidden; display:flex; align-items:center; justify-content:center; }
  .sh-map-pin { position:absolute; width:9px; height:9px; border-radius:50% 50% 50% 0; transform:rotate(-45deg); box-shadow:0 0 0 2px rgba(255,255,255,.8); }
  .sh-section-lbl { font-size:9px; font-weight:600; text-transform:uppercase; letter-spacing:.06em; color:#9ca3af; margin-bottom:8px; }
  .sh-divider { border:none; border-top:1px solid #e8eaef; margin:10px 0; }
  .sh-score-row { display:flex; align-items:center; justify-content:space-between; padding:6px 0; border-bottom:1px solid #f0f0f5; font-size:11px; }
  .sh-score-row:last-child { border-bottom:none; }
  .sh-score-bar { width:80px; height:5px; background:#f0f0f5; border-radius:99px; overflow:hidden; margin-left:8px; }
  .sh-score-bar-fill { height:100%; border-radius:99px; }
  .sh-score-right { display:flex; align-items:center; gap:6px; }
`;

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState(0);

  const src = `${BASE_URL}&pageName=${TABS[activeTab].page}`;

  return (
    <div className="flex h-full w-full overflow-hidden">
      <style>{SHARED_CSS}</style>

      <aside className="relative w-48 shrink-0 flex flex-col pt-4 px-3 gap-1 bg-white">
        <div className="absolute top-0 right-0 w-[1px] h-full bg-emerald-500/10">
          <div style={{
            position: "absolute", top: "-120px", left: 0, width: "100%", height: "120px",
            background: "linear-gradient(180deg, transparent 0%, #22c55e 40%, #86efac 55%, #22c55e 70%, transparent 100%)",
            filter: "blur(1px)",
            animation: "sidebar-beam-travel 3s linear infinite",
          }} />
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
              <span className={`w-1.5 h-1.5 rounded-full bg-green-500 transition-opacity duration-200 ${isActive ? "opacity-100" : "opacity-0"}`} />
              {tab.label}
            </button>
          );
        })}
      </aside>

      <main className="flex-1 bg-neutral-50 overflow-hidden">
        <div style={{ width: "100%", height: "100%", overflow: "hidden", position: "relative" }}>
          <iframe
            key={src}
            src={src}
            style={{
              width: "100%",
              height: "calc(100% + 40px)",
              border: "none",
            }}
            title={TABS[activeTab].label}
            allowFullScreen
          />
        </div>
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