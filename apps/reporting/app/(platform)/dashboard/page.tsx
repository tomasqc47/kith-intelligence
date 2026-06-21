"use client";
import { useState } from "react";

const TABS = [
  { label: "Geral" },
  { label: "Financeiro" },
  { label: "Arrendamento" },
  { label: "Detalhe Ativo" },
  { label: "Valorização" },
  { label: "Operações" },
  { label: "Relatórios BI" },
];

/* ─── Shared CSS injected once ─────────────────────────────────────────── */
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

/* ─── D1: GERAL ─────────────────────────────────────────────────────────── */
function GeralDashboard() {
  return (
    <div className="sh-page">
      <div className="sh-page-header">
        <div>
          <div className="sh-page-title">Visão Geral do Portfólio</div>
          <div className="sh-page-sub">Atualizado jun 2025 · Todos os ativos · ETL</div>
        </div>
        <div className="sh-header-pills">
          <div className="sh-hpill"><span className="dot" />Portugal</div>
          <div className="sh-hpill">2025</div>
          <div className="sh-hpill" style={{ color: "#9ca3af" }}>Hoje, 08:42</div>
        </div>
      </div>

      <div className="sh-kpi-row c5">
        {[
          { color: "green", lbl: "Total de Ativos", val: "147", badge: "up", btext: "+6 YTD", ctx: "vs. 141 em jan" },
          { color: "blue", lbl: "Ativos Arrendados", val: "118", badge: "up", btext: "+4", ctx: "este trimestre" },
          { color: "red", lbl: "Ativos Vagos", val: "21", badge: "down", btext: "−2", ctx: "vs. mês anterior" },
          { color: "green", lbl: "Taxa de Ocupação", val: <>80<sup>%</sup></>, badge: "up", btext: "▲1.4pp", ctx: "vs. dezembro" },
          { color: "purple", lbl: "Área Bruta Total", val: <>312<sup>k m²</sup></>, badge: "neu", btext: "ABL média 2 124 m²", ctx: "" },
        ].map((k, i) => (
          <div key={i} className={`sh-kpi ${k.color}`}>
            <div className="sh-kpi-lbl">{k.lbl}</div>
            <div className="sh-kpi-val">{k.val}</div>
            <div className="sh-kpi-foot"><span className={`sh-badge ${k.badge}`}>{k.btext}</span>{k.ctx && <span className="sh-ctx">{k.ctx}</span>}</div>
          </div>
        ))}
      </div>

      <div className="sh-grid13">
        <div className="sh-card">
          <div className="sh-card-head">
            <div><div className="sh-card-title">Distribuição de Ocupação</div><div className="sh-card-sub">Por estado do ativo</div></div>
            <span className="sh-tag green">Jun 2025</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 20, padding: 14 }}>
            <div style={{ position: "relative", width: 120, height: 120, flexShrink: 0 }}>
              <svg viewBox="0 0 120 120" width="120" height="120">
                <circle cx="60" cy="60" r="44" fill="none" stroke="#f0f0f5" strokeWidth="16" />
                <circle cx="60" cy="60" r="44" fill="none" stroke="#10b981" strokeWidth="16" strokeDasharray="222 276.5" strokeDashoffset="69" />
                <circle cx="60" cy="60" r="44" fill="none" stroke="#ef4444" strokeWidth="16" strokeDasharray="39.5 276.5" strokeDashoffset="-153" />
                <circle cx="60" cy="60" r="44" fill="none" stroke="#3b82f6" strokeWidth="16" strokeDasharray="9.4 276.5" strokeDashoffset="-192.5" />
                <circle cx="60" cy="60" r="44" fill="none" stroke="#f59e0b" strokeWidth="16" strokeDasharray="5.5 276.5" strokeDashoffset="-201.9" />
              </svg>
              <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", textAlign: "center" }}>
                <div style={{ fontSize: 20, fontWeight: 700 }}>80%</div>
                <div style={{ fontSize: 8, color: "#9ca3af", textTransform: "uppercase", letterSpacing: ".05em" }}>Ocupado</div>
              </div>
            </div>
            <div style={{ flex: 1 }}>
              {[
                { color: "#10b981", name: "Arrendado", val: 118, pct: "80.3%" },
                { color: "#ef4444", name: "Vago", val: 21, pct: "14.3%" },
                { color: "#3b82f6", name: "Desenvolvimento", val: 5, pct: "3.4%" },
                { color: "#f59e0b", name: "Reserva", val: 3, pct: "2.0%" },
              ].map(l => (
                <div key={l.name} className="sh-legend-item">
                  <div className="sh-legend-left"><div className="sh-legend-dot" style={{ background: l.color }} /><span className="sh-legend-name">{l.name}</span></div>
                  <div><span className="sh-legend-val">{l.val}</span><span className="sh-legend-pct">{l.pct}</span></div>
                </div>
              ))}
            </div>
          </div>
          <div style={{ borderTop: "1px solid #e8eaef", padding: "12px 14px" }}>
            <div className="sh-section-lbl">Ocupação por Tipo</div>
            {[
              { lbl: "Habitação", pct: 88, color: "#10b981" }, { lbl: "Escritório", pct: 76, color: "#3b82f6" },
              { lbl: "Comércio", pct: 71, color: "#8b5cf6" }, { lbl: "Industrial", pct: 82, color: "#f59e0b" },
              { lbl: "Logística", pct: 94, color: "#10b981" },
            ].map(b => (
              <div key={b.lbl} className="sh-bar-row">
                <div className="sh-bar-lbl">{b.lbl}</div>
                <div className="sh-bar-track"><div className="sh-bar-fill" style={{ width: `${b.pct}%`, background: b.color }} /></div>
                <div className="sh-bar-num" style={{ color: b.color }}>{b.pct}%</div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="sh-card">
            <div className="sh-card-head"><div><div className="sh-card-title">Distribuição Geográfica</div><div className="sh-card-sub">Ativos por região</div></div></div>
            <div className="sh-map">
              <svg width="60" height="90" viewBox="0 0 60 90" style={{ opacity: .2 }}><path d="M22 7L42 6L45 19L49 34L45 53L41 68L34 83L26 86L19 75L15 56L13 38L15 23Z" fill="#10b981" stroke="#fff" strokeWidth="1.5" /></svg>
              <div className="sh-map-pin" style={{ background: "#10b981", top: "36%", left: "43%" }} />
              <div className="sh-map-pin" style={{ background: "#10b981", top: "50%", left: "35%" }} />
              <div className="sh-map-pin" style={{ background: "#3b82f6", top: "62%", left: "40%" }} />
              <div className="sh-map-pin" style={{ background: "#f59e0b", top: "28%", left: "52%" }} />
              <div className="sh-map-pin" style={{ background: "#ef4444", top: "72%", left: "47%" }} />
            </div>
            <table className="sh-tbl">
              <thead><tr><th>Região</th><th>Ativos</th><th>Ocupação</th><th>Estado</th></tr></thead>
              <tbody>
                {[
                  { r: "Lisboa", a: 58, o: "83%", t: "green", l: "Bom" }, { r: "Porto", a: 41, o: "79%", t: "green", l: "Bom" },
                  { r: "Centro", a: 28, o: "71%", t: "amber", l: "Atenção" }, { r: "Algarve", a: 14, o: "86%", t: "green", l: "Bom" },
                  { r: "Alentejo", a: 6, o: "50%", t: "red", l: "Crítico" },
                ].map(r => (
                  <tr key={r.r}><td className="fw6">{r.r}</td><td>{r.a}</td><td>{r.o}</td><td><span className={`sh-tag ${r.t}`}>{r.l}</span></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="sh-grid3">
        <div className="sh-card">
          <div className="sh-card-head"><div><div className="sh-card-title">Evolução da ABL</div><div className="sh-card-sub">Área bruta arrendável (m²)</div></div></div>
          <div className="sh-spark-body">
            <div className="sh-spark-big">312 380 m²</div>
            <div className="sh-spark-sub">+18 240 m² adicionados em 2025</div>
            <svg width="100%" height="50" viewBox="0 0 280 50" style={{ overflow: "visible" }}>
              <defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10b981" stopOpacity=".15" /><stop offset="100%" stopColor="#10b981" stopOpacity="0" /></linearGradient></defs>
              <path d="M0,42 L28,40 L56,38 L84,36 L112,33 L140,29 L168,25 L196,21 L224,17 L252,12 L280,8" fill="none" stroke="#10b981" strokeWidth="1.8" strokeLinejoin="round" />
              <path d="M0,42 L28,40 L56,38 L84,36 L112,33 L140,29 L168,25 L196,21 L224,17 L252,12 L280,8 L280,50 L0,50Z" fill="url(#g1)" />
            </svg>
            <div className="sh-month-labels">{["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov"].map(m => <span key={m}>{m}</span>)}</div>
          </div>
        </div>
        <div className="sh-card">
          <div className="sh-card-head"><div><div className="sh-card-title">Ativos de Maior Valor</div><div className="sh-card-sub">Por valor de referência</div></div></div>
          <table className="sh-tbl">
            <thead><tr><th>Código</th><th>Tipo</th><th>Ref. (M€)</th></tr></thead>
            <tbody>
              {[["MOA-0042","Escritório","8.4"],["MOA-0017","Logística","6.1"],["MOA-0089","Comércio","5.7"],["MOA-0031","Habitação","4.9"],["MOA-0104","Industrial","4.2"]].map(([c,t,v]) => (
                <tr key={c}><td className="fw6">{c}</td><td>{t}</td><td className="fw6">{v}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="sh-card">
          <div className="sh-card-head"><div><div className="sh-card-title">Atividade Recente</div><div className="sh-card-sub">Últimas alterações de estado</div></div></div>
          <div style={{ padding: "6px 0" }}>
            {[
              { color: "#10b981", title: "MOA-0122 arrendado", sub: "Contrato assinado · 2 jun" },
              { color: "#ef4444", title: "MOA-0055 ficou vago", sub: "Contrato expirado · 1 jun" },
              { color: "#3b82f6", title: "MOA-0077 em desenvolvimento", sub: "Obras iniciadas · 28 mai" },
              { color: "#10b981", title: "MOA-0039 avaliação atualizada", sub: "+8.2% vs. avaliação anterior · 25 mai" },
            ].map((a, i) => (
              <div key={i} className="sh-activity-item">
                <div className="sh-act-dot" style={{ background: a.color }} />
                <div><div className="sh-act-title">{a.title}</div><div className="sh-act-sub">{a.sub}</div></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── D2: FINANCEIRO ────────────────────────────────────────────────────── */
function FinanceiroDashboard() {
  return (
    <div className="sh-page">
      <div className="sh-page-header">
        <div>
          <div className="sh-page-title">Dashboard Financeiro</div>
          <div className="sh-page-sub">Rendimentos, custos e NOI · Jun 2025</div>
        </div>
        <div className="sh-header-pills">
          <div className="sh-hpill"><span className="dot" />Portugal</div>
          <div className="sh-hpill">YTD 2025</div>
        </div>
      </div>

      <div className="sh-kpi-row c5">
        {[
          { color: "green", lbl: "Receita Renda YTD", val: <>2.34<sup>M€</sup></>, badge: "up", btext: "▲6.2%", ctx: "vs. jan–jun 2024" },
          { color: "red", lbl: "Custos Totais YTD", val: <>0.81<sup>M€</sup></>, badge: "down", btext: "▲3.1%", ctx: "vs. período anterior" },
          { color: "blue", lbl: "NOI YTD", val: <>1.53<sup>M€</sup></>, badge: "up", btext: "▲7.8%", ctx: "margem 65.4%" },
          { color: "amber", lbl: "Pagamentos em Atraso", val: <>142<sup>k€</sup></>, badge: "down", btext: "+18k€", ctx: "vs. mês anterior" },
          { color: "purple", lbl: "Mais-valia Latente", val: <>38.2<sup>M€</sup></>, badge: "neu", btext: "ratio 1.24×", ctx: "aval./livro" },
        ].map((k, i) => (
          <div key={i} className={`sh-kpi ${k.color}`}>
            <div className="sh-kpi-lbl">{k.lbl}</div>
            <div className="sh-kpi-val">{k.val}</div>
            <div className="sh-kpi-foot"><span className={`sh-badge ${k.badge}`}>{k.btext}</span><span className="sh-ctx">{k.ctx}</span></div>
          </div>
        ))}
      </div>

      <div className="sh-grid3" style={{ marginBottom: 10 }}>
        {/* Yields */}
        <div className="sh-card">
          <div className="sh-card-head"><div><div className="sh-card-title">Yields do Portfólio</div><div className="sh-card-sub">Anualizado sobre valor de referência</div></div><span className="sh-tag green">Anual</span></div>
          <div className="sh-card-body">
            <div className="sh-section-lbl">Por tipo de rendimento</div>
            {[["Yield Bruto","72%","#10b981","7.2%","#059669"],["Yield Líquido","51%","#3b82f6","5.1%","#2563eb"],["Yield Líq. s/IMI","58%","#8b5cf6","5.8%","#7c3aed"],["Cash-on-Asset","48%","#f59e0b","4.8%","#d97706"]].map(([l,w,c,v,vc]) => (
              <div key={l} className="sh-bar-row"><div className="sh-bar-lbl">{l}</div><div className="sh-bar-track"><div className="sh-bar-fill" style={{ width: w, background: c }} /></div><div className="sh-bar-num" style={{ color: vc }}>{v}</div></div>
            ))}
            <hr className="sh-divider" />
            <div className="sh-section-lbl">Por tipo de imóvel</div>
            {[["Logística","84%","#10b981","8.4%","#059669"],["Industrial","76%","#10b981","7.6%","#059669"],["Habitação","64%","#3b82f6","6.4%","#2563eb"],["Escritório","55%","#8b5cf6","5.5%","#7c3aed"],["Comércio","49%","#f59e0b","4.9%","#d97706"]].map(([l,w,c,v,vc]) => (
              <div key={l} className="sh-bar-row"><div className="sh-bar-lbl">{l}</div><div className="sh-bar-track"><div className="sh-bar-fill" style={{ width: w, background: c }} /></div><div className="sh-bar-num" style={{ color: vc }}>{v}</div></div>
            ))}
          </div>
        </div>
        {/* NOI Waterfall */}
        <div className="sh-card">
          <div className="sh-card-head"><div><div className="sh-card-title">Decomposição do NOI</div><div className="sh-card-sub">Renda → custos → resultado</div></div><span className="sh-tag blue">Jun 2025</span></div>
          <div className="sh-card-body">
            {[["Renda devida (mensal)","+390 000 €","pos"],["Renda recebida","+378 500 €","pos"],["Renda perdida (vacância)","−11 500 €","neg"],["Custos operacionais","−62 400 €","neg"],["IMI (mensal)","−18 200 €","neg"],["Outros custos","−43 700 €","neg"]].map(([l,v,cls]) => (
              <div key={l} className="sh-wf-row"><span className="sh-wf-lbl">{l}</span><span className={cls}>{v}</span></div>
            ))}
            <div className="sh-wf-row total"><span className="sh-wf-lbl">NOI Mensal</span><span className="pos">243 200 €</span></div>
            <hr className="sh-divider" />
            <div className="sh-section-lbl">Margem NOI por Região</div>
            {[["Lisboa","69%","#10b981","#059669"],["Porto","64%","#3b82f6","#2563eb"],["Algarve","71%","#10b981","#059669"],["Alentejo","38%","#ef4444","#dc2626"]].map(([l,w,c,vc]) => (
              <div key={l} className="sh-bar-row"><div className="sh-bar-lbl">{l}</div><div className="sh-bar-track"><div className="sh-bar-fill" style={{ width: w, background: c }} /></div><div className="sh-bar-num" style={{ color: vc }}>{w}</div></div>
            ))}
          </div>
        </div>
        {/* Overdue */}
        <div className="sh-card">
          <div className="sh-card-head"><div><div className="sh-card-title">Pagamentos em Atraso</div><div className="sh-card-sub">Ativos com rendas vencidas</div></div><span className="sh-tag red">8 ativos</span></div>
          <table className="sh-tbl">
            <thead><tr><th>Ativo</th><th>Inquilino</th><th>Em falta</th><th>Estado</th></tr></thead>
            <tbody>
              {[
                ["MOA-0055","TechLisboa Lda","28 400 €","red","Crítico"],["MOA-0031","Retail Norte SA","19 200 €","amber","Atraso"],
                ["MOA-0089","GreenSpaces Lda","16 750 €","amber","Atraso"],["MOA-0017","LogiPT SA","12 100 €","amber","Atraso"],
                ["MOA-0104","Alentejo Ind.","9 800 €","amber","Atraso"],["MOA-0122","PortoCom Lda","7 300 €","blue","Pendente"],
                ["MOA-0039","HabitarBem SA","5 100 €","blue","Pendente"],["MOA-0077","Arco Centro Lda","3 350 €","blue","Pendente"],
              ].map(([c,t,v,s,sl]) => (
                <tr key={c}><td className="fw6">{c}</td><td className="muted">{t}</td><td className="neg">{v}</td><td><span className={`sh-tag ${s}`}>{sl}</span></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="sh-grid2">
        <div className="sh-card">
          <div className="sh-card-head"><div><div className="sh-card-title">Avaliação vs. Valor Contabilístico</div><div className="sh-card-sub">Top ativos por mais-valia latente</div></div><span className="sh-tag purple">Equity oculto</span></div>
          <table className="sh-tbl">
            <thead><tr><th>Ativo</th><th>Avaliação</th><th>V. Contab.</th><th>Ratio</th><th>MV</th></tr></thead>
            <tbody>
              {[
                ["MOA-0042","Escritório · Lisboa","9.2 M€","7.4 M€","1.24×","green","+1.8M€","pos"],
                ["MOA-0017","Logística · Porto","7.8 M€","5.9 M€","1.32×","green","+1.9M€","pos"],
                ["MOA-0089","Comércio · Algarve","6.4 M€","5.1 M€","1.25×","green","+1.3M€","pos"],
                ["MOA-0031","Habitação · Lisboa","5.6 M€","4.8 M€","1.17×","green","+0.8M€","pos"],
                ["MOA-0104","Industrial · Centro","4.1 M€","4.4 M€","0.93×","red","−0.3M€","neg"],
              ].map(([c,s,av,bk,rt,rt_c,mv,mv_c]) => (
                <tr key={c}>
                  <td><div className="fw6">{c}</div><div className="muted" style={{ fontSize: 9.5 }}>{s}</div></td>
                  <td className="fw6">{av}</td><td className="muted">{bk}</td>
                  <td><span className={`sh-tag ${rt_c}`}>{rt}</span></td>
                  <td className={mv_c}>{mv}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="sh-card">
            <div className="sh-card-head"><div><div className="sh-card-title">Retorno Total do Portfólio</div><div className="sh-card-sub">Income return + apreciação de capital</div></div><span className="sh-tag green">Excelente</span></div>
            <div className="sh-gauge-strip">
              {[["Income Return","#059669","4.8%","60%","#10b981","cash-on-asset"],["Capital CAGR","#3b82f6","3.9%","49%","#3b82f6","5 anos"],["Retorno Total","#8b5cf6","8.7%","87%","#8b5cf6",""],["IMI / Ref.","#f59e0b","0.34%","17%","#f59e0b","taxa efetiva"]].map(([l,vc,v,w,c,s],i) => (
                <div key={i}><div className="sh-gauge-lbl">{l}</div><div className="sh-gauge-val" style={{ color: vc }}>{v}</div><div className="sh-gauge-bar"><div className="sh-gauge-fill" style={{ width: w, background: c }} /></div><div className="sh-gauge-sub">{i===2 ? <span className="sh-tag green">Excelente</span> : s}</div></div>
              ))}
            </div>
          </div>
          <div className="sh-card" style={{ flex: 1 }}>
            <div className="sh-card-head"><div><div className="sh-card-title">Evolução da Mais-valia Latente</div><div className="sh-card-sub">Avaliação − valor contabilístico</div></div></div>
            <div className="sh-spark-body">
              <div className="sh-spark-big">38.2 M€</div>
              <div className="sh-spark-sub">+4.1 M€ acumulado em 2025</div>
              <svg width="100%" height="44" viewBox="0 0 280 44" style={{ overflow: "visible" }}>
                <defs><linearGradient id="g2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#8b5cf6" stopOpacity=".15" /><stop offset="100%" stopColor="#8b5cf6" stopOpacity="0" /></linearGradient></defs>
                <path d="M0,36 L28,34 L56,32 L84,30 L112,26 L140,22 L168,18 L196,15 L224,11 L252,8 L280,5" fill="none" stroke="#8b5cf6" strokeWidth="1.8" strokeLinejoin="round" />
                <path d="M0,36 L28,34 L56,32 L84,30 L112,26 L140,22 L168,18 L196,15 L224,11 L252,8 L280,5 L280,44 L0,44Z" fill="url(#g2)" />
              </svg>
              <div className="sh-month-labels">{["jan","fev","mar","abr","mai","jun"].map(m => <span key={m}>{m}</span>)}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── D3: ARRENDAMENTO ──────────────────────────────────────────────────── */
function ArrendamentoDashboard() {
  return (
    <div className="sh-page">
      <div className="sh-page-header">
        <div>
          <div className="sh-page-title">Arrendamento & Inquilinos</div>
          <div className="sh-page-sub">Pipeline de expiração, risco de renovação e histórico · Jun 2025</div>
        </div>
        <div className="sh-header-pills">
          <div className="sh-hpill"><span className="dot" />Contratos ativos</div>
          <div className="sh-hpill">118 arrendados</div>
        </div>
      </div>

      <div className="sh-kpi-row c4">
        {[
          { color: "blue", lbl: "Contratos Ativos", val: "118", badge: "up", btext: "+4 este trimestre", ctx: "" },
          { color: "amber", lbl: "Expiram em 90 dias", val: "14", badge: "warn", btext: "▲ risco médio", ctx: "monitorizar" },
          { color: "green", lbl: "Probabilidade Renovação", val: <>73<sup>%</sup></>, badge: "up", btext: "score médio", ctx: "" },
          { color: "purple", lbl: "Rendimento Projetado", val: <>2.1<sup>M€</sup></>, badge: "neu", btext: "12 meses", ctx: "contratos ativos" },
        ].map((k, i) => (
          <div key={i} className={`sh-kpi ${k.color}`}>
            <div className="sh-kpi-lbl">{k.lbl}</div>
            <div className="sh-kpi-val">{k.val}</div>
            <div className="sh-kpi-foot"><span className={`sh-badge ${k.badge}`}>{k.btext}</span>{k.ctx && <span className="sh-ctx">{k.ctx}</span>}</div>
          </div>
        ))}
      </div>

      <div className="sh-grid13">
        <div className="sh-card">
          <div className="sh-card-head"><div><div className="sh-card-title">Pipeline de Expiração</div><div className="sh-card-sub">Contratos por prazo restante</div></div><span className="sh-tag amber">14 urgentes</span></div>
          <table className="sh-tbl">
            <thead><tr><th>Ativo</th><th>Inquilino</th><th>Início</th><th>Fim</th><th>Meses Rest.</th><th>Renovável</th><th>Prob.</th></tr></thead>
            <tbody>
              {[
                ["MOA-0055","TechLisboa Lda","jan 2020","ago 2025","red","2","green","Sim","#059669","82%"],
                ["MOA-0031","Retail Norte SA","mar 2021","set 2025","red","3","green","Sim","#d97706","55%"],
                ["MOA-0089","GreenSpaces Lda","jun 2022","out 2025","amber","4","gray","Não","#dc2626","30%"],
                ["MOA-0017","LogiPT SA","jan 2020","nov 2025","amber","5","green","Sim","#059669","91%"],
                ["MOA-0104","Alentejo Ind.","abr 2021","dez 2025","amber","6","green","Sim","#d97706","48%"],
                ["MOA-0042","LxOffice SA","fev 2022","fev 2026","green","8","green","Sim","#059669","88%"],
                ["MOA-0122","PortoCom Lda","mai 2023","mai 2026","green","11","green","Sim","#059669","76%"],
                ["MOA-0039","HabitarBem SA","set 2022","ago 2026","green","14","gray","Não","#d97706","62%"],
              ].map(([c,t,s,e,mc,mv,rc,rl,pc,pv]) => (
                <tr key={c}>
                  <td className="fw6">{c}</td><td className="muted">{t}</td><td>{s}</td><td>{e}</td>
                  <td><span className={`sh-tag ${mc}`}>{mv}</span></td>
                  <td><span className={`sh-tag ${rc}`}>{rl}</span></td>
                  <td className="fw6" style={{ color: pc }}>{pv}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="sh-card">
            <div className="sh-card-head"><div><div className="sh-card-title">Risco de Renovação</div><div className="sh-card-sub">Por probabilidade estimada</div></div></div>
            <div className="sh-card-body">
              {[["Alta (≥80%)","72%","#10b981","34","#059669"],["Média (50–79%)","50%","#f59e0b","24","#d97706"],["Baixa (<50%)","25%","#ef4444","12","#dc2626"]].map(([l,w,c,n,vc]) => (
                <div key={l} className="sh-bar-row"><div className="sh-bar-lbl">{l}</div><div className="sh-bar-track"><div className="sh-bar-fill" style={{ width: w, background: c }} /></div><div className="sh-bar-num" style={{ color: vc }}>{n}</div></div>
              ))}
            </div>
          </div>
          <div className="sh-card">
            <div className="sh-card-head"><div><div className="sh-card-title">Tendência de Renda</div><div className="sh-card-sub">Evolução vs. contrato anterior</div></div></div>
            <div className="sh-card-body">
              {[["MOA-0042","82%","#10b981","+12%","pos"],["MOA-0017","71%","#10b981","+8%","pos"],["MOA-0122","60%","#3b82f6","+5%","pos"],["MOA-0089","50%","#f59e0b","+2%",""],["MOA-0104","30%","#ef4444","−4%","neg"]].map(([l,w,c,v,cls]) => (
                <div key={l} className="sh-bar-row"><div className="sh-bar-lbl">{l}</div><div className="sh-bar-track"><div className="sh-bar-fill" style={{ width: w, background: c }} /></div><div className={`sh-bar-num ${cls}`}>{v}</div></div>
              ))}
            </div>
          </div>
          <div className="sh-card">
            <div className="sh-card-head"><div><div className="sh-card-title">Rendimento Projetado 12m</div><div className="sh-card-sub">Contratos ativos · regressão</div></div></div>
            <div className="sh-spark-body" style={{ padding: "10px 14px" }}>
              <div className="sh-spark-big">2 148 000 €</div>
              <div className="sh-spark-sub">Rendimento projetado total</div>
              <svg width="100%" height="40" viewBox="0 0 280 40">
                <defs><linearGradient id="g3" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3b82f6" stopOpacity=".15" /><stop offset="100%" stopColor="#3b82f6" stopOpacity="0" /></linearGradient></defs>
                <path d="M0,32 L40,29 L80,27 L120,25 L160,22 L200,18 L240,14 L280,10" fill="none" stroke="#3b82f6" strokeWidth="1.8" />
                <path d="M0,32 L40,29 L80,27 L120,25 L160,22 L200,18 L240,14 L280,10 L280,40 L0,40Z" fill="url(#g3)" />
              </svg>
              <div className="sh-month-labels">{["jul","ago","set","out","nov","dez","jan"].map(m => <span key={m}>{m}</span>)}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── D4: DETALHE ATIVO ─────────────────────────────────────────────────── */
function DetalheAtivoDashboard() {
  return (
    <div className="sh-page">
      <div className="sh-page-header">
        <div>
          <div className="sh-page-title">Detalhe do Ativo</div>
          <div className="sh-page-sub">Ficha individual · MOA-0042 · Escritório · Lisboa</div>
        </div>
        <div className="sh-header-pills">
          <div className="sh-hpill"><span className="dot" />Arrendado</div>
          <div className="sh-hpill">LxOffice SA</div>
        </div>
      </div>

      <div className="sh-kpi-row c4">
        {[
          { color: "green", lbl: "Valor de Referência", val: <>8.4<sup>M€</sup></>, badge: "up", btext: "+8.2% avaliação" },
          { color: "blue", lbl: "Área Bruta", val: <>3 200<sup> m²</sup></>, badge: "neu", btext: "Piso 1–4" },
          { color: "amber", lbl: "Idade do Ativo", val: <>18<sup> anos</sup></>, badge: "warn", btext: "Construção 2007" },
          { color: "purple", lbl: "Amenities Score", val: <>10<sup>/13</sup></>, badge: "neu", btext: "77% completo" },
        ].map((k, i) => (
          <div key={i} className={`sh-kpi ${k.color}`}>
            <div className="sh-kpi-lbl">{k.lbl}</div>
            <div className="sh-kpi-val">{k.val}</div>
            <div className="sh-kpi-foot"><span className={`sh-badge ${k.badge}`}>{k.btext}</span></div>
          </div>
        ))}
      </div>

      <div className="sh-grid2">
        <div className="sh-card">
          <div className="sh-card-head"><div><div className="sh-card-title">Atributos Físicos & Financeiros</div><div className="sh-card-sub">Dados da ficha de ativo</div></div></div>
          <table className="sh-tbl">
            <thead><tr><th>Atributo</th><th>Valor</th></tr></thead>
            <tbody>
              {[
                ["Código","MOA-0042",true],["Tipo","Escritório",false],["Região","Lisboa – Marquês de Pombal",false],
                ["Proprietário","FUNDO IMOB. ALFA (FIA-001)",false],["Classe Energética",<span className="sh-tag green">A</span>,false],
                ["Valor Contabilístico","7.4 M€",true],["Valor de Avaliação","9.2 M€",true],
                ["Valor Tributável","6.1 M€",false],["IMI Anual","18 300 €",false],["IMI / Ref.","0.22%",false],
                ["Mais-valia Latente",<span className="pos">+1.8 M€</span>,false],["Imparidades","0 €",false],
                ["Ok para vender",<span className="sh-tag green">Sim</span>,false],
                ["Garantia Financiamento",<span className="sh-tag gray">Não</span>,false],
                ["Documentação",<span className="sh-badge neu">87% completo</span>,false],
              ].map(([a,v,bold],i) => (
                <tr key={i}><td className="muted">{a}</td><td className={bold ? "fw6" : ""}>{v}</td></tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="sh-card">
            <div className="sh-card-head"><div><div className="sh-card-title">Amenities</div><div className="sh-card-sub">Inventário de características</div></div><span className="sh-tag green">Score 77%</span></div>
            <div className="sh-card-body" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
              {[
                {ok:true,name:"Garagem"},{ok:true,name:"Estacionamento"},{ok:true,name:"Ar Condicionado"},{ok:true,name:"Painéis Solares"},
                {ok:false,name:"Bomba de Calor"},{ok:true,name:"Wallbox EV"},{ok:false,name:"Varanda"},{ok:true,name:"Terraço"},
                {ok:true,name:"Cozinha Equipada"},{ok:true,name:"Aquecimento Central"},{ok:true,name:"CCTV"},{ok:true,name:"Porteiro"},{ok:false,name:"Domótica"},
              ].map(({ok,name}) => (
                <div key={name} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11 }}>
                  <span style={{ color: ok ? "#10b981" : "#ef4444", fontSize: 14 }}>{ok ? "✓" : "✗"}</span> {name}
                </div>
              ))}
            </div>
          </div>
          <div className="sh-card">
            <div className="sh-card-head"><div><div className="sh-card-title">Histórico do Inquilino</div><div className="sh-card-sub">LxOffice SA · desde fev 2022</div></div></div>
            <table className="sh-tbl">
              <thead><tr><th>Período</th><th>Renda Mensal</th><th>Estado</th></tr></thead>
              <tbody>
                {[["fev 22 – jan 23","14 200 €"],["fev 23 – jan 24","15 100 €"],["fev 24 – jan 25","15 900 €"],["fev 25 – jun 25","16 400 €"]].map(([p,r]) => (
                  <tr key={p}><td>{p}</td><td>{r}</td><td><span className="sh-tag green">Pago</span></td></tr>
                ))}
              </tbody>
            </table>
            <div className="sh-card-body" style={{ paddingTop: 8 }}>
              <div style={{ display: "flex", gap: 16, fontSize: 11 }}>
                {[{l:"Renda inicial",v:"14 200 €/mês",pos:false},{l:"Renda atual",v:"16 400 €/mês",pos:false},{l:"Variação total",v:"+15.5%",pos:true},{l:"Total pago",v:"745 600 €",pos:false}].map(({l,v,pos}) => (
                  <div key={l}><div className="muted" style={{ fontSize: 9.5 }}>{l}</div><div className={`fw6${pos?" pos":""}`}>{v}</div></div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── D5: VALORIZAÇÃO ───────────────────────────────────────────────────── */
function ValorizacaoDashboard() {
  return (
    <div className="sh-page">
      <div className="sh-page-header">
        <div>
          <div className="sh-page-title">Valorização & Retornos</div>
          <div className="sh-page-sub">Evolução de valor, yields e ranking de retorno total · Jun 2025</div>
        </div>
        <div className="sh-header-pills">
          <div className="sh-hpill"><span className="dot" />147 ativos</div>
          <div className="sh-hpill">CAGR 5 anos</div>
        </div>
      </div>

      <div className="sh-kpi-row c4">
        {[
          { color: "green", lbl: "Valor Total Avaliado", val: <>156<sup>M€</sup></>, badge: "up", btext: "▲5.1% YTD" },
          { color: "blue", lbl: "Valor Contabilístico", val: <>117<sup>M€</sup></>, badge: "neu", btext: "livro consolidado" },
          { color: "purple", lbl: "Equity Oculto Total", val: <>38.2<sup>M€</sup></>, badge: "up", btext: "ratio 1.33×" },
          { color: "amber", lbl: "Imparidades Totais", val: <>2.1<sup>M€</sup></>, badge: "warn", btext: "8 ativos afetados" },
        ].map((k, i) => (
          <div key={i} className={`sh-kpi ${k.color}`}>
            <div className="sh-kpi-lbl">{k.lbl}</div>
            <div className="sh-kpi-val">{k.val}</div>
            <div className="sh-kpi-foot"><span className={`sh-badge ${k.badge}`}>{k.btext}</span></div>
          </div>
        ))}
      </div>

      <div className="sh-grid2">
        <div className="sh-card">
          <div className="sh-card-head"><div><div className="sh-card-title">Ranking de Retorno Total</div><div className="sh-card-sub">Income + apreciação de capital · top 10</div></div><span className="sh-tag green">CAGR 5A</span></div>
          <table className="sh-tbl">
            <thead><tr><th>#</th><th>Ativo</th><th>Tipo</th><th>Yield Bruto</th><th>CAGR</th><th>Retorno Total</th><th>Label</th></tr></thead>
            <tbody>
              {[
                {n:1,c:"MOA-0017",t:"Logística",yb:"8.4%",cagr:"5.2%",rt:"13.6%",tc:"green",tl:"Excelente"},
                {n:2,c:"MOA-0042",t:"Escritório",yb:"7.9%",cagr:"4.8%",rt:"12.7%",tc:"green",tl:"Excelente"},
                {n:3,c:"MOA-0122",t:"Habitação",yb:"6.4%",cagr:"5.1%",rt:"11.5%",tc:"green",tl:"Excelente"},
                {n:4,c:"MOA-0089",t:"Comércio",yb:"5.8%",cagr:"3.9%",rt:"9.7%",tc:"green",tl:"Bom"},
                {n:5,c:"MOA-0039",t:"Industrial",yb:"7.6%",cagr:"1.8%",rt:"9.4%",tc:"green",tl:"Bom"},
                {n:6,c:"MOA-0031",t:"Habitação",yb:"6.1%",cagr:"1.2%",rt:"7.3%",tc:"green",tl:"Bom"},
                {n:7,c:"MOA-0077",t:"Escritório",yb:"4.9%",cagr:"2.1%",rt:"7.0%",tc:"amber",tl:"Neutro"},
                {n:8,c:"MOA-0055",t:"Comércio",yb:"4.2%",cagr:"1.4%",rt:"5.6%",tc:"amber",tl:"Neutro"},
                {n:9,c:"MOA-0104",t:"Industrial",yb:"3.8%",cagr:"-0.4%",rt:"3.4%",tc:"amber",tl:"Neutro"},
                {n:10,c:"MOA-0015",t:"Comércio",yb:"2.1%",cagr:"-1.8%",rt:"0.3%",tc:"red",tl:"Negativo"},
              ].map(({n,c,t,yb,cagr,rt,tc,tl}) => (
                <tr key={c}>
                  <td className="muted">{n}</td><td className="fw6">{c}</td><td>{t}</td>
                  <td className="pos">{yb}</td>
                  <td className={parseFloat(cagr)<0?"neg":"pos"}>{cagr}</td>
                  <td className={`fw6 ${parseFloat(rt)<5?"":"pos"}`}>{rt}</td>
                  <td><span className={`sh-tag ${tc}`}>{tl}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="sh-card">
            <div className="sh-card-head"><div><div className="sh-card-title">Evolução do Valor Total</div><div className="sh-card-sub">Valor avaliado vs. contabilístico (M€)</div></div></div>
            <div className="sh-spark-body">
              <div style={{ display: "flex", gap: 20, marginBottom: 8 }}>
                <div><div className="muted" style={{ fontSize: 9.5 }}>Valor Avaliado</div><div className="fw6" style={{ fontSize: 16, color: "#8b5cf6" }}>156 M€</div></div>
                <div><div className="muted" style={{ fontSize: 9.5 }}>V. Contabilístico</div><div className="fw6" style={{ fontSize: 16 }}>117 M€</div></div>
              </div>
              <svg width="100%" height="60" viewBox="0 0 280 60">
                <path d="M0,48 L40,45 L80,42 L120,38 L160,33 L200,27 L240,20 L280,13" fill="none" stroke="#8b5cf6" strokeWidth="1.8" strokeLinejoin="round" strokeDasharray="4 2" />
                <path d="M0,50 L40,49 L80,48 L120,47 L160,46 L200,45 L240,44 L280,43" fill="none" stroke="#9ca3af" strokeWidth="1.5" strokeLinejoin="round" />
              </svg>
              <div style={{ display: "flex", gap: 12, fontSize: 9.5, color: "#9ca3af", marginTop: 4 }}>
                <span style={{ display: "flex", alignItems: "center", gap: 4 }}><span style={{ width: 16, height: 2, background: "#8b5cf6", display: "inline-block", borderRadius: 2 }} />Avaliação</span>
                <span style={{ display: "flex", alignItems: "center", gap: 4 }}><span style={{ width: 16, height: 2, background: "#9ca3af", display: "inline-block", borderRadius: 2 }} />Livro</span>
              </div>
            </div>
          </div>
          <div className="sh-card">
            <div className="sh-card-head"><div><div className="sh-card-title">Equity Oculto por Tipo</div><div className="sh-card-sub">Avaliação − valor contabilístico</div></div></div>
            <div className="sh-card-body">
              {[["Escritório","78%","#8b5cf6","12.4M€","#7c3aed"],["Logística","65%","#3b82f6","9.8M€","#2563eb"],["Habitação","55%","#10b981","8.1M€","#059669"],["Comércio","42%","#f59e0b","5.2M€","#d97706"],["Industrial","18%","#ef4444","2.7M€","#dc2626"]].map(([l,w,c,v,vc]) => (
                <div key={l} className="sh-bar-row"><div className="sh-bar-lbl">{l}</div><div className="sh-bar-track"><div className="sh-bar-fill" style={{ width: w, background: c }} /></div><div className="sh-bar-num fw6" style={{ color: vc }}>{v}</div></div>
              ))}
            </div>
          </div>
          <div className="sh-card">
            <div className="sh-card-head"><div><div className="sh-card-title">Rácio IMI / Mercado</div><div className="sh-card-sub">Por tipo de imóvel</div></div></div>
            <div className="sh-card-body">
              {[["Habitação","18%","#10b981","0.18%","#059669"],["Escritório","34%","#f59e0b","0.34%","#d97706"],["Comércio","41%","#f59e0b","0.41%","#d97706"],["Industrial","28%","#3b82f6","0.28%","#2563eb"],["Logística","22%","#10b981","0.22%","#059669"]].map(([l,w,c,v,vc]) => (
                <div key={l} className="sh-bar-row"><div className="sh-bar-lbl">{l}</div><div className="sh-bar-track"><div className="sh-bar-fill" style={{ width: w, background: c }} /></div><div className="sh-bar-num" style={{ color: vc }}>{v}</div></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── D6: OPERAÇÕES ─────────────────────────────────────────────────────── */
function OperacoesDashboard() {
  return (
    <div className="sh-page">
      <div className="sh-page-header">
        <div>
          <div className="sh-page-title">Operações & Scoring</div>
          <div className="sh-page-sub">Vacância, scores de venda/rendimento e impacto de amenities · Jun 2025</div>
        </div>
        <div className="sh-header-pills">
          <div className="sh-hpill"><span className="dot" />21 vagos</div>
          <div className="sh-hpill">Análise mart</div>
        </div>
      </div>

      <div className="sh-kpi-row c4">
        {[
          { color: "red", lbl: "Ativos Vagos", val: "21", badge: "down", btext: "+2 este mês" },
          { color: "amber", lbl: "Custo Vacância YTD", val: <>284<sup>k€</sup></>, badge: "down", btext: "renda perdida" },
          { color: "green", lbl: "Score Médio Venda", val: <>68<sup>/100</sup></>, badge: "up", btext: "▲4 pts vs jan" },
          { color: "blue", lbl: "Consistência Pagamento", val: <>91<sup>%</sup></>, badge: "up", btext: "portfólio ativo" },
        ].map((k, i) => (
          <div key={i} className={`sh-kpi ${k.color}`}>
            <div className="sh-kpi-lbl">{k.lbl}</div>
            <div className="sh-kpi-val">{k.val}</div>
            <div className="sh-kpi-foot"><span className={`sh-badge ${k.badge}`}>{k.btext}</span></div>
          </div>
        ))}
      </div>

      <div className="sh-grid2">
        <div className="sh-card">
          <div className="sh-card-head"><div><div className="sh-card-title">Períodos de Vacância</div><div className="sh-card-sub">Ativos vagos – duração e custo estimado</div></div><span className="sh-tag red">21 ativos</span></div>
          <table className="sh-tbl">
            <thead><tr><th>Ativo</th><th>Tipo</th><th>Vago desde</th><th>Duração</th><th>Custo/mês</th><th>Custo total</th></tr></thead>
            <tbody>
              {[
                ["MOA-0063","Escritório","jan 2025","6 meses","8 400 €","50 400 €"],
                ["MOA-0081","Comércio","fev 2025","5 meses","5 200 €","26 000 €"],
                ["MOA-0029","Habitação","mar 2025","4 meses","3 100 €","12 400 €"],
                ["MOA-0111","Industrial","abr 2025","3 meses","6 700 €","20 100 €"],
                ["MOA-0047","Logística","mai 2025","2 meses","9 200 €","18 400 €"],
                ["MOA-0093","Escritório","mai 2025","2 meses","7 800 €","15 600 €"],
                ["MOA-0055","Comércio","jun 2025","1 mês","4 400 €","4 400 €"],
              ].map(([c,t,vs,d,cm,ct]) => (
                <tr key={c}><td className="fw6">{c}</td><td>{t}</td><td>{vs}</td><td>{d}</td><td className="neg">{cm}</td><td className="neg">{ct}</td></tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="sh-card">
            <div className="sh-card-head"><div><div className="sh-card-title">Scoring de Ativos</div><div className="sh-card-sub">Scores de venda e estabilidade de rendimento</div></div></div>
            <div className="sh-card-body">
              <div className="sh-section-lbl">Score de Venda (sellScore)</div>
              {[
                ["MOA-0042","green","Vender","88%","#10b981","88"],
                ["MOA-0017","green","Vender","82%","#10b981","82"],
                ["MOA-0089","amber","Manter","64%","#f59e0b","64"],
                ["MOA-0104","red","Rever","31%","#ef4444","31"],
              ].map(([c,tc,tl,w,bc,score]) => (
                <div key={c} className="sh-score-row">
                  <span className="fw6">{c}</span>
                  <div className="sh-score-right">
                    <span className={`sh-tag ${tc}`}>{tl}</span>
                    <div className="sh-score-bar"><div className="sh-score-bar-fill" style={{ width: w, background: bc }} /></div>
                    <span style={{ fontSize: 11, fontWeight: 600, color: bc }}>{score}</span>
                  </div>
                </div>
              ))}
              <hr className="sh-divider" />
              <div className="sh-section-lbl">Score de Estabilidade de Rendimento</div>
              {[
                ["MOA-0017","green","Alta","94%","#10b981","94"],
                ["MOA-0042","green","Alta","91%","#10b981","91"],
                ["MOA-0031","amber","Média","62%","#f59e0b","62"],
                ["MOA-0055","red","Baixa","28%","#ef4444","28"],
              ].map(([c,tc,tl,w,bc,score]) => (
                <div key={c} className="sh-score-row">
                  <span className="fw6">{c}</span>
                  <div className="sh-score-right">
                    <span className={`sh-tag ${tc}`}>{tl}</span>
                    <div className="sh-score-bar"><div className="sh-score-bar-fill" style={{ width: w, background: bc }} /></div>
                    <span style={{ fontSize: 11, fontWeight: 600, color: bc }}>{score}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="sh-card">
            <div className="sh-card-head"><div><div className="sh-card-title">Impacto de Amenities</div><div className="sh-card-sub">Delta de renda vs. ativos sem amenity</div></div><span className="sh-tag purple">Análise estatística</span></div>
            <div className="sh-card-body">
              {[["Painéis Solares","72%","#10b981","+7.2%","pos"],["Wallbox EV","65%","#10b981","+6.5%","pos"],["Garagem","58%","#3b82f6","+5.8%","pos"],["CCTV","34%","#8b5cf6","+3.4%","pos"],["Ar Condicionado","28%","#f59e0b","+2.8%","pos"],["Domótica","20%","#9ca3af","+2.0%",""]].map(([l,w,c,v,cls]) => (
                <div key={l} className="sh-bar-row"><div className="sh-bar-lbl">{l}</div><div className="sh-bar-track"><div className="sh-bar-fill" style={{ width: w, background: c }} /></div><div className={`sh-bar-num ${cls}`}>{v}</div></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Shell ─────────────────────────────────────────────────────────────── */
export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState(0);

  const panels = [
    <GeralDashboard />,
    <FinanceiroDashboard />,
    <ArrendamentoDashboard />,
    <DetalheAtivoDashboard />,
    <ValorizacaoDashboard />,
    <OperacoesDashboard />,
    <iframe src="https://app.powerbi.com/reportEmbed?reportId=2" style={{ width: "100%", height: "100%", border: "none" }} title="Relatórios BI" allowFullScreen />,
  ];

  return (
    <div className="flex h-full w-full overflow-hidden">
      <style>{SHARED_CSS}</style>

      {/* ── Sidebar (original, untouched) ── */}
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

      {/* ── Main content ── */}
      <main className="flex-1 bg-neutral-50 overflow-hidden" style={{ position: "relative" }}>
        {panels.map((panel, i) => (
          <div key={i} style={{ display: activeTab === i ? "block" : "none", height: "100%", overflow: "auto" }}>
            {panel}
          </div>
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