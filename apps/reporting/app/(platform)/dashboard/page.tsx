"use client";
import { useState } from "react";

const TABS = [
  { label: "Geral", embedUrl: undefined },
  { label: "Ativos", embedUrl: "https://app.powerbi.com/reportEmbed?reportId=2" },
  { label: "Financeiro", embedUrl: undefined },
  { label: "Centros de Custo", embedUrl: "https://app.powerbi.com/reportEmbed?reportId=4" },
];

function GeralDashboard() {
  return (
    <div style={{
      fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      background: "#f5f6fa",
      color: "#1a1d2e",
      fontSize: "13px",
      height: "100%",
      overflowY: "auto",
      padding: "20px",
      boxSizing: "border-box",
    }}>
      <style>{`
        .g-kpi-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; margin-bottom: 16px; }
        .g-kpi-card { background: #fff; border: 1px solid #e8eaef; border-radius: 10px; padding: 16px 18px 14px; box-shadow: 0 1px 3px rgba(0,0,0,0.06); position: relative; overflow: hidden; }
        .g-kpi-card::before { content: ''; position: absolute; top: 0; left: 0; right: 0; height: 3px; border-radius: 10px 10px 0 0; }
        .g-kpi-card.green::before { background: #10b981; }
        .g-kpi-card.blue::before { background: #3b82f6; }
        .g-kpi-card.danger::before { background: #ef4444; }
        .g-kpi-card.purple::before { background: #8b5cf6; }
        .g-kpi-label { font-size: 10.5px; font-weight: 500; text-transform: uppercase; letter-spacing: 0.06em; color: #9ca3af; margin-bottom: 8px; }
        .g-kpi-value { font-size: 26px; font-weight: 700; letter-spacing: -0.02em; line-height: 1; color: #1a1d2e; }
        .g-kpi-value sup { font-size: 13px; font-weight: 600; vertical-align: super; margin-left: 2px; }
        .g-kpi-sub { margin-top: 8px; display: flex; align-items: center; gap: 5px; }
        .g-badge { font-size: 10px; font-weight: 600; padding: 2px 6px; border-radius: 4px; }
        .g-badge.up { background: #d1fae5; color: #059669; }
        .g-badge.down { background: #fee2e2; color: #dc2626; }
        .g-badge.neutral { background: #dbeafe; color: #2563eb; }
        .g-ctx { font-size: 10px; color: #9ca3af; }

        .g-main-grid { display: grid; grid-template-columns: 1.55fr 1fr; gap: 12px; margin-bottom: 12px; }
        .g-card { background: #fff; border: 1px solid #e8eaef; border-radius: 10px; box-shadow: 0 1px 3px rgba(0,0,0,0.06); overflow: hidden; }
        .g-card-header { display: flex; align-items: center; justify-content: space-between; padding: 14px 18px 10px; border-bottom: 1px solid #e8eaef; }
        .g-card-title { font-size: 12px; font-weight: 600; color: #1a1d2e; }
        .g-card-subtitle { font-size: 10px; color: #9ca3af; margin-top: 1px; }

        .g-donut-wrap { display: flex; align-items: center; gap: 24px; padding: 20px 18px; }
        .g-legend-item { display: flex; align-items: center; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #e8eaef; }
        .g-legend-item:last-child { border-bottom: none; }
        .g-legend-left { display: flex; align-items: center; gap: 8px; }
        .g-legend-dot { width: 8px; height: 8px; border-radius: 2px; }
        .g-legend-name { font-size: 11px; color: #6b7280; }
        .g-legend-val { font-size: 12px; font-weight: 600; color: #1a1d2e; }
        .g-legend-pct { font-size: 10px; color: #9ca3af; margin-left: 4px; }

        .g-bar-row { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
        .g-bar-label { width: 90px; font-size: 10.5px; color: #6b7280; text-align: right; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .g-bar-track { flex: 1; height: 7px; background: #f5f6fa; border-radius: 99px; overflow: hidden; }
        .g-bar-fill { height: 100%; border-radius: 99px; }
        .g-bar-count { width: 28px; font-size: 10.5px; font-weight: 600; color: #1a1d2e; text-align: right; }

        .g-bottom-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; }
        .g-spark-wrap { padding: 10px 18px 16px; }
        .g-spark-kpi { font-size: 20px; font-weight: 700; letter-spacing: -0.02em; color: #1a1d2e; }
        .g-spark-sub { font-size: 10px; color: #9ca3af; margin-bottom: 10px; margin-top: 2px; }

        .g-state-table { width: 100%; border-collapse: collapse; }
        .g-state-table th { font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: #9ca3af; padding: 6px 18px; text-align: left; border-bottom: 1px solid #e8eaef; }
        .g-state-table td { padding: 9px 18px; font-size: 11.5px; border-bottom: 1px solid #e8eaef; }
        .g-state-table tr:last-child td { border-bottom: none; }
        .g-pill { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 10px; font-weight: 600; }
        .g-pill-good { background: #d1fae5; color: #059669; }
        .g-pill-warn { background: #fef3c7; color: #d97706; }
        .g-pill-crit { background: #fee2e2; color: #dc2626; }

        .g-map { margin: 12px 18px; height: 160px; border-radius: 8px; background: linear-gradient(135deg, #e8f5e9 0%, #e3f2fd 50%, #ede7f6 100%); position: relative; overflow: hidden; display: flex; align-items: center; justify-content: center; }
        .g-map-pin { position: absolute; width: 10px; height: 10px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); box-shadow: 0 0 0 3px rgba(255,255,255,0.8); }

        .g-activity-item { padding: 8px 18px; display: flex; align-items: flex-start; gap: 10px; border-bottom: 1px solid #e8eaef; }
        .g-activity-item:last-child { border-bottom: none; }
        .g-activity-dot { width: 6px; height: 6px; border-radius: 50%; margin-top: 4px; flex-shrink: 0; }
        .g-activity-title { font-size: 11.5px; font-weight: 500; }
        .g-activity-sub { font-size: 10px; color: #9ca3af; }
      `}</style>

      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "20px" }}>
        <div>
          <div style={{ fontSize: "16px", fontWeight: 600, letterSpacing: "-0.01em" }}>Visão Geral do Portfólio</div>
          <div style={{ fontSize: "11px", color: "#9ca3af", marginTop: "2px" }}>Atualizado em junho 2025 · Todos os ativos · Dados do armazém ETL</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {[{ label: "Portugal", dot: true }, { label: "2025", dot: false }].map(({ label, dot }) => (
            <div key={label} style={{ background: "#fff", border: "1px solid #e8eaef", borderRadius: "6px", padding: "5px 12px", fontSize: "11px", color: "#6b7280", display: "flex", alignItems: "center", gap: "5px" }}>
              {dot && <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#10b981", display: "inline-block" }} />}
              {label}
            </div>
          ))}
          <div style={{ fontSize: "10px", color: "#9ca3af", background: "#fff", border: "1px solid #e8eaef", borderRadius: "6px", padding: "5px 10px" }}>Última atualização: hoje, 08:42</div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="g-kpi-grid">
        {[
          { color: "green", label: "Total de Ativos", value: "147", badge: "+6 YTD", badgeType: "up", ctx: "vs. 141 em jan" },
          { color: "blue", label: "Ativos Arrendados", value: "118", badge: "+4", badgeType: "up", ctx: "este trimestre" },
          { color: "danger", label: "Ativos Vagos", value: "21", badge: "−2", badgeType: "down", ctx: "vs. mês anterior" },
          { color: "green", label: "Taxa de Ocupação", value: <>80<sup>%</sup></>, badge: "▲ 1.4pp", badgeType: "up", ctx: "vs. dezembro" },
          { color: "purple", label: "Área Bruta Total", value: <>312<sup>k m²</sup></>, badge: "ABL média 2 124 m²", badgeType: "neutral", ctx: "" },
        ].map((k, i) => (
          <div key={i} className={`g-kpi-card ${k.color}`}>
            <div className="g-kpi-label">{k.label}</div>
            <div className="g-kpi-value">{k.value}</div>
            <div className="g-kpi-sub">
              <span className={`g-badge ${k.badgeType}`}>{k.badge}</span>
              {k.ctx && <span className="g-ctx">{k.ctx}</span>}
            </div>
          </div>
        ))}
      </div>

      {/* Main Grid */}
      <div className="g-main-grid">
        {/* Left: Donut + bars */}
        <div className="g-card">
          <div className="g-card-header">
            <div>
              <div className="g-card-title">Distribuição de Ocupação</div>
              <div className="g-card-subtitle">Por estado atual do ativo</div>
            </div>
            <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 4, fontWeight: 500, background: "#d1fae5", color: "#059669" }}>Jun 2025</span>
          </div>
          <div className="g-donut-wrap">
            <div style={{ position: "relative", width: 140, height: 140, flexShrink: 0 }}>
              <svg viewBox="0 0 140 140" width="140" height="140">
                <circle cx="70" cy="70" r="52" fill="none" stroke="#f0f0f5" strokeWidth="18"/>
                <circle cx="70" cy="70" r="52" fill="none" stroke="#10b981" strokeWidth="18" strokeDasharray="262.7 326.7" strokeDashoffset="81.7"/>
                <circle cx="70" cy="70" r="52" fill="none" stroke="#ef4444" strokeWidth="18" strokeDasharray="46.7 326.7" strokeDashoffset="-181"/>
                <circle cx="70" cy="70" r="52" fill="none" stroke="#3b82f6" strokeWidth="18" strokeDasharray="11.1 326.7" strokeDashoffset="-227.7"/>
                <circle cx="70" cy="70" r="52" fill="none" stroke="#f59e0b" strokeWidth="18" strokeDasharray="6.5 326.7" strokeDashoffset="-238.8"/>
              </svg>
              <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", textAlign: "center" }}>
                <div style={{ fontSize: 22, fontWeight: 700 }}>80%</div>
                <div style={{ fontSize: 9, color: "#9ca3af", fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.05em" }}>Ocupado</div>
              </div>
            </div>
            <div style={{ flex: 1 }}>
              {[
                { color: "#10b981", name: "Arrendado", val: 118, pct: "80.3%" },
                { color: "#ef4444", name: "Vago", val: 21, pct: "14.3%" },
                { color: "#3b82f6", name: "Em Desenvolvimento", val: 5, pct: "3.4%" },
                { color: "#f59e0b", name: "Reserva", val: 3, pct: "2.0%" },
              ].map(l => (
                <div key={l.name} className="g-legend-item">
                  <div className="g-legend-left">
                    <div className="g-legend-dot" style={{ background: l.color }} />
                    <span className="g-legend-name">{l.name}</span>
                  </div>
                  <div>
                    <span className="g-legend-val">{l.val}</span>
                    <span className="g-legend-pct">{l.pct}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div style={{ borderTop: "1px solid #e8eaef", padding: "14px 18px 12px" }}>
            <div style={{ fontSize: "10.5px", fontWeight: 600, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 10 }}>Ocupação por Tipo de Imóvel</div>
            {[
              { label: "Habitação", pct: 88, color: "#10b981" },
              { label: "Escritório", pct: 76, color: "#3b82f6" },
              { label: "Comércio", pct: 71, color: "#8b5cf6" },
              { label: "Industrial", pct: 82, color: "#f59e0b" },
              { label: "Logística", pct: 94, color: "#10b981" },
            ].map(b => (
              <div key={b.label} className="g-bar-row">
                <div className="g-bar-label">{b.label}</div>
                <div className="g-bar-track"><div className="g-bar-fill" style={{ width: `${b.pct}%`, background: b.color }} /></div>
                <div className="g-bar-count">{b.pct}%</div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Map + table */}
        <div className="g-card">
          <div className="g-card-header">
            <div>
              <div className="g-card-title">Distribuição Geográfica</div>
              <div className="g-card-subtitle">Ativos por região</div>
            </div>
          </div>
          <div className="g-map">
            <svg width="80" height="120" viewBox="0 0 80 120" style={{ opacity: 0.25 }}>
              <path d="M30 10 L55 8 L60 25 L65 45 L60 70 L55 90 L45 110 L35 115 L25 100 L20 75 L18 50 L20 30 Z" fill="#10b981" stroke="#fff" strokeWidth="2"/>
            </svg>
            <div className="g-map-pin" style={{ background: "#10b981", top: "38%", left: "44%" }} />
            <div className="g-map-pin" style={{ background: "#10b981", top: "52%", left: "36%" }} />
            <div className="g-map-pin" style={{ background: "#3b82f6", top: "62%", left: "40%" }} />
            <div className="g-map-pin" style={{ background: "#f59e0b", top: "30%", left: "52%" }} />
            <div className="g-map-pin" style={{ background: "#10b981", top: "70%", left: "48%" }} />
          </div>
          <table className="g-state-table" style={{ marginTop: 2 }}>
            <thead>
              <tr><th>Região</th><th>Ativos</th><th>Ocupação</th><th>Estado</th></tr>
            </thead>
            <tbody>
              {[
                { region: "Lisboa", assets: 58, occ: "83%", pill: "good", label: "Bom" },
                { region: "Porto", assets: 41, occ: "79%", pill: "good", label: "Bom" },
                { region: "Centro", assets: 28, occ: "71%", pill: "warn", label: "Atenção" },
                { region: "Algarve", assets: 14, occ: "86%", pill: "good", label: "Bom" },
                { region: "Alentejo", assets: 6, occ: "50%", pill: "crit", label: "Crítico" },
              ].map(r => (
                <tr key={r.region}>
                  <td style={{ fontWeight: 600 }}>{r.region}</td>
                  <td>{r.assets}</td>
                  <td>{r.occ}</td>
                  <td><span className={`g-pill g-pill-${r.pill}`}>{r.label}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom Grid */}
      <div className="g-bottom-grid">
        {/* Sparkline */}
        <div className="g-card">
          <div className="g-card-header">
            <div>
              <div className="g-card-title">Evolução da ABL</div>
              <div className="g-card-subtitle">Área bruta arrendável (m²)</div>
            </div>
          </div>
          <div className="g-spark-wrap">
            <div className="g-spark-kpi">312 380 m²</div>
            <div className="g-spark-sub">+18 240 m² adicionados em 2025</div>
            <svg width="100%" height="56" viewBox="0 0 300 56" style={{ overflow: "visible" }}>
              <defs>
                <linearGradient id="sg2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.18"/>
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0"/>
                </linearGradient>
              </defs>
              <path d="M0,46 L30,44 L60,42 L90,40 L120,38 L150,34 L180,30 L210,26 L240,22 L270,16 L300,10" fill="none" stroke="#10b981" strokeWidth="2" strokeLinejoin="round"/>
              <path d="M0,46 L30,44 L60,42 L90,40 L120,38 L150,34 L180,30 L210,26 L240,22 L270,16 L300,10 L300,56 L0,56 Z" fill="url(#sg2)"/>
            </svg>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9.5px", color: "#9ca3af", marginTop: 4 }}>
              {["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov"].map(m => <span key={m}>{m}</span>)}
            </div>
          </div>
        </div>

        {/* Top assets */}
        <div className="g-card">
          <div className="g-card-header">
            <div>
              <div className="g-card-title">Ativos de Maior Valor</div>
              <div className="g-card-subtitle">Por valor de referência</div>
            </div>
          </div>
          <table className="g-state-table">
            <thead><tr><th>Código</th><th>Tipo</th><th>Ref. (M€)</th></tr></thead>
            <tbody>
              {[
                { code: "MOA-0042", type: "Escritório", val: "8.4" },
                { code: "MOA-0017", type: "Logística", val: "6.1" },
                { code: "MOA-0089", type: "Comércio", val: "5.7" },
                { code: "MOA-0031", type: "Habitação", val: "4.9" },
                { code: "MOA-0104", type: "Industrial", val: "4.2" },
              ].map(a => (
                <tr key={a.code}>
                  <td style={{ fontWeight: 600 }}>{a.code}</td>
                  <td>{a.type}</td>
                  <td style={{ fontWeight: 700 }}>{a.val}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Recent activity */}
        <div className="g-card">
          <div className="g-card-header">
            <div>
              <div className="g-card-title">Atividade Recente</div>
              <div className="g-card-subtitle">Últimas alterações de estado</div>
            </div>
          </div>
          <div style={{ padding: "8px 0" }}>
            {[
              { color: "#10b981", title: "MOA-0122 arrendado", sub: "Contrato assinado · 2 jun" },
              { color: "#ef4444", title: "MOA-0055 ficou vago", sub: "Contrato expirado · 1 jun" },
              { color: "#3b82f6", title: "MOA-0077 em desenvolvimento", sub: "Obras iniciadas · 28 mai" },
              { color: "#10b981", title: "MOA-0039 avaliação atualizada", sub: "+8.2% vs. avaliação anterior · 25 mai" },
            ].map((a, i) => (
              <div key={i} className="g-activity-item">
                <div className="g-activity-dot" style={{ background: a.color }} />
                <div>
                  <div className="g-activity-title">{a.title}</div>
                  <div className="g-activity-sub">{a.sub}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function FinanceiroDashboard() {
  return (
    <div style={{
      fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      background: "var(--bg, #f5f6fa)",
      color: "var(--text-primary, #1a1d2e)",
      fontSize: "13px",
      height: "100%",
      overflowY: "auto",
      padding: "16px 20px 20px",
      boxSizing: "border-box",
    }}>
      <style>{`
        :root {
          --bg: #f5f6fa;
          --surface: #ffffff;
          --border: #e8eaef;
          --text-primary: #1a1d2e;
          --text-secondary: #6b7280;
          --text-muted: #9ca3af;
          --accent: #10b981;
          --accent-dim: #d1fae5;
          --warn: #f59e0b;
          --warn-dim: #fef3c7;
          --danger: #ef4444;
          --danger-dim: #fee2e2;
          --blue: #3b82f6;
          --blue-dim: #dbeafe;
          --purple: #8b5cf6;
          --purple-dim: #ede9fe;
          --radius: 10px;
          --shadow: 0 1px 3px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04);
        }

        .header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
        .header h1 { font-size: 15px; font-weight: 600; letter-spacing: -0.01em; }
        .header p { font-size: 11px; color: var(--text-muted); margin-top: 2px; }
        .header-right { display: flex; align-items: center; gap: 8px; }
        .pill { background: var(--surface); border: 1px solid var(--border); border-radius: 6px; padding: 4px 10px; font-size: 11px; color: var(--text-secondary); display: flex; align-items: center; gap: 5px; }
        .pill .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--accent); }

        .kpi-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; margin-bottom: 12px; }
        .kpi { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 12px 14px 10px; box-shadow: var(--shadow); position: relative; overflow: hidden; }
        .kpi::before { content: ''; position: absolute; top: 0; left: 0; right: 0; height: 3px; border-radius: var(--radius) var(--radius) 0 0; }
        .kpi.green::before { background: var(--accent); }
        .kpi.blue::before { background: var(--blue); }
        .kpi.warn::before { background: var(--warn); }
        .kpi.danger::before { background: var(--danger); }
        .kpi.purple::before { background: var(--purple); }
        .kpi-label { font-size: 10px; font-weight: 500; text-transform: uppercase; letter-spacing: 0.06em; color: var(--text-muted); margin-bottom: 6px; }
        .kpi-value { font-size: 20px; font-weight: 700; letter-spacing: -0.02em; line-height: 1; }
        .kpi-value sup { font-size: 11px; font-weight: 600; vertical-align: super; }
        .kpi-sub { margin-top: 6px; display: flex; align-items: center; gap: 4px; }
        .badge { font-size: 9.5px; font-weight: 600; padding: 1px 5px; border-radius: 4px; }
        .badge.up { background: var(--accent-dim); color: #059669; }
        .badge.down { background: var(--danger-dim); color: #dc2626; }
        .badge.neu { background: var(--blue-dim); color: #2563eb; }
        .kpi-ctx { font-size: 10px; color: var(--text-muted); }

        .row { display: grid; gap: 10px; margin-bottom: 10px; }
        .row.cols-3 { grid-template-columns: 1.1fr 1fr 0.9fr; }
        .row.cols-2 { grid-template-columns: 1.3fr 1fr; }

        .card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); box-shadow: var(--shadow); overflow: hidden; }
        .card-head { display: flex; align-items: center; justify-content: space-between; padding: 10px 14px 8px; border-bottom: 1px solid var(--border); }
        .card-title { font-size: 11.5px; font-weight: 600; }
        .card-sub { font-size: 10px; color: var(--text-muted); margin-top: 1px; }
        .tag { font-size: 10px; padding: 2px 7px; border-radius: 4px; font-weight: 500; }
        .tag.green { background: var(--accent-dim); color: #059669; }
        .tag.warn { background: var(--warn-dim); color: #d97706; }
        .tag.danger { background: var(--danger-dim); color: #dc2626; }
        .tag.blue { background: var(--blue-dim); color: #2563eb; }
        .tag.purple { background: var(--purple-dim); color: #7c3aed; }

        .yield-body { padding: 10px 14px 12px; }
        .yield-row { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
        .yield-row:last-child { margin-bottom: 0; }
        .yield-label { width: 110px; font-size: 10.5px; color: var(--text-secondary); }
        .yield-track { flex: 1; height: 6px; background: var(--bg); border-radius: 99px; overflow: hidden; }
        .yield-fill { height: 100%; border-radius: 99px; }
        .yield-val { width: 36px; font-size: 10.5px; font-weight: 600; text-align: right; }

        .waterfall-body { padding: 10px 14px 12px; }
        .wf-row { display: flex; align-items: center; justify-content: space-between; padding: 5px 0; border-bottom: 1px solid var(--border); font-size: 11.5px; }
        .wf-row:last-child { border-bottom: none; }
        .wf-row.total { font-weight: 700; }
        .wf-lbl { color: var(--text-secondary); }
        .wf-row.total .wf-lbl { color: var(--text-primary); }
        .pos { color: #059669; }
        .neg { color: #dc2626; }

        .tbl { width: 100%; border-collapse: collapse; }
        .tbl th { font-size: 9.5px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-muted); padding: 5px 14px; text-align: left; border-bottom: 1px solid var(--border); }
        .tbl td { padding: 7px 14px; font-size: 11px; border-bottom: 1px solid var(--border); }
        .tbl tr:last-child td { border-bottom: none; }

        .valbook-body { padding: 10px 14px 12px; }
        .vb-row { display: flex; align-items: center; justify-content: space-between; padding: 5px 0; border-bottom: 1px solid var(--border); font-size: 11.5px; }
        .vb-row:last-child { border-bottom: none; }
        .vb-name { font-weight: 600; }
        .vb-meta { font-size: 10px; color: var(--text-muted); }

        .gauge-strip { display: flex; gap: 6px; padding: 10px 14px 12px; flex-wrap: wrap; }
        .gauge-item { flex: 1; min-width: 80px; }
        .gauge-lbl { font-size: 10px; color: var(--text-muted); margin-bottom: 4px; }
        .gauge-val { font-size: 16px; font-weight: 700; line-height: 1; margin-bottom: 4px; }
        .gauge-bar { height: 4px; border-radius: 99px; background: var(--bg); overflow: hidden; margin-bottom: 2px; }
        .gauge-bar-fill { height: 100%; border-radius: 99px; }
        .gauge-sub { font-size: 9.5px; color: var(--text-muted); }

        .spark-wrap { padding: 10px 14px 12px; }
        .spark-big { font-size: 18px; font-weight: 700; letter-spacing: -0.02em; }
        .spark-sub { font-size: 10px; color: var(--text-muted); margin-bottom: 8px; margin-top: 2px; }
        svg.sparkline { width: 100%; overflow: visible; }
        .return-label { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 10px; font-weight: 600; }
      `}</style>

      {/* Header */}
      <div className="header">
        <div>
          <h1>Dashboard Financeiro</h1>
          <p>Rendimentos, custos e valorização · Jun 2025 · Portugal</p>
        </div>
        <div className="header-right">
          <div className="pill"><span className="dot"></span>Portugal</div>
          <div className="pill">2025</div>
          <div className="pill" style={{ color: "var(--text-muted)" }}>Atualizado hoje, 08:42</div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="kpi-grid">
        <div className="kpi green">
          <div className="kpi-label">Receita Renda YTD</div>
          <div className="kpi-value">2.34<sup>M€</sup></div>
          <div className="kpi-sub"><span className="badge up">▲ 6.2%</span><span className="kpi-ctx">vs. jan–jun 2024</span></div>
        </div>
        <div className="kpi danger">
          <div className="kpi-label">Custos Totais YTD</div>
          <div className="kpi-value">0.81<sup>M€</sup></div>
          <div className="kpi-sub"><span className="badge down">▲ 3.1%</span><span className="kpi-ctx">vs. período anterior</span></div>
        </div>
        <div className="kpi blue">
          <div className="kpi-label">NOI YTD</div>
          <div className="kpi-value">1.53<sup>M€</sup></div>
          <div className="kpi-sub"><span className="badge up">▲ 7.8%</span><span className="kpi-ctx">margem 65.4%</span></div>
        </div>
        <div className="kpi warn">
          <div className="kpi-label">Pagamentos em Atraso</div>
          <div className="kpi-value">142<sup>k€</sup></div>
          <div className="kpi-sub"><span className="badge down">+18k€</span><span className="kpi-ctx">vs. mês anterior</span></div>
        </div>
        <div className="kpi purple">
          <div className="kpi-label">Mais-valia Latente</div>
          <div className="kpi-value">38.2<sup>M€</sup></div>
          <div className="kpi-sub"><span className="badge neu">ratio 1.24×</span><span className="kpi-ctx">avaliação/livro</span></div>
        </div>
      </div>

      {/* Row 1: Yields | NOI Waterfall | Overdue */}
      <div className="row cols-3">
        {/* Yields */}
        <div className="card">
          <div className="card-head">
            <div><div className="card-title">Yields do Portfólio</div><div className="card-sub">Por tipo de rendimento anualizado</div></div>
            <span className="tag green">Anualizado</span>
          </div>
          <div className="yield-body">
            <div style={{ fontSize: "10px", fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "8px" }}>Yield sobre valor de referência</div>
            <div className="yield-row">
              <div className="yield-label">Yield Bruto</div>
              <div className="yield-track"><div className="yield-fill" style={{ width: "72%", background: "#10b981" }}></div></div>
              <div className="yield-val" style={{ color: "#059669" }}>7.2%</div>
            </div>
            <div className="yield-row">
              <div className="yield-label">Yield Líquido</div>
              <div className="yield-track"><div className="yield-fill" style={{ width: "51%", background: "#3b82f6" }}></div></div>
              <div className="yield-val" style={{ color: "#2563eb" }}>5.1%</div>
            </div>
            <div className="yield-row">
              <div className="yield-label">Yield Líq. s/ IMI</div>
              <div className="yield-track"><div className="yield-fill" style={{ width: "58%", background: "#8b5cf6" }}></div></div>
              <div className="yield-val" style={{ color: "#7c3aed" }}>5.8%</div>
            </div>
            <div className="yield-row">
              <div className="yield-label">Cash-on-Asset</div>
              <div className="yield-track"><div className="yield-fill" style={{ width: "48%", background: "#f59e0b" }}></div></div>
              <div className="yield-val" style={{ color: "#d97706" }}>4.8%</div>
            </div>
            <div style={{ borderTop: "1px solid var(--border)", marginTop: "10px", paddingTop: "10px" }}>
              <div style={{ fontSize: "10px", fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "8px" }}>Por tipo de imóvel</div>
              <div className="yield-row">
                <div className="yield-label">Logística</div>
                <div className="yield-track"><div className="yield-fill" style={{ width: "84%", background: "#10b981" }}></div></div>
                <div className="yield-val" style={{ color: "#059669" }}>8.4%</div>
              </div>
              <div className="yield-row">
                <div className="yield-label">Industrial</div>
                <div className="yield-track"><div className="yield-fill" style={{ width: "76%", background: "#10b981" }}></div></div>
                <div className="yield-val" style={{ color: "#059669" }}>7.6%</div>
              </div>
              <div className="yield-row">
                <div className="yield-label">Habitação</div>
                <div className="yield-track"><div className="yield-fill" style={{ width: "64%", background: "#3b82f6" }}></div></div>
                <div className="yield-val" style={{ color: "#2563eb" }}>6.4%</div>
              </div>
              <div className="yield-row">
                <div className="yield-label">Escritório</div>
                <div className="yield-track"><div className="yield-fill" style={{ width: "55%", background: "#8b5cf6" }}></div></div>
                <div className="yield-val" style={{ color: "#7c3aed" }}>5.5%</div>
              </div>
              <div className="yield-row">
                <div className="yield-label">Comércio</div>
                <div className="yield-track"><div className="yield-fill" style={{ width: "49%", background: "#f59e0b" }}></div></div>
                <div className="yield-val" style={{ color: "#d97706" }}>4.9%</div>
              </div>
            </div>
          </div>
        </div>

        {/* NOI Waterfall */}
        <div className="card">
          <div className="card-head">
            <div><div className="card-title">Decomposição do NOI</div><div className="card-sub">Renda → custos → resultado</div></div>
            <span className="tag blue">Jun 2025</span>
          </div>
          <div className="waterfall-body">
            <div className="wf-row"><span className="wf-lbl">Renda devida (mensal)</span><span className="pos">+390 000 €</span></div>
            <div className="wf-row"><span className="wf-lbl">Renda recebida</span><span className="pos">+378 500 €</span></div>
            <div className="wf-row"><span className="wf-lbl">Renda perdida</span><span className="neg">−11 500 €</span></div>
            <div className="wf-row"><span className="wf-lbl">Custos operacionais</span><span className="neg">−62 400 €</span></div>
            <div className="wf-row"><span className="wf-lbl">IMI (mensal)</span><span className="neg">−18 200 €</span></div>
            <div className="wf-row"><span className="wf-lbl">Outros custos</span><span className="neg">−54 700 €</span></div>
            <div className="wf-row total"><span className="wf-lbl">NOI Mensal</span><span className="pos">243 200 €</span></div>
            <div style={{ marginTop: "12px", background: "var(--bg)", borderRadius: "8px", padding: "10px 12px" }}>
              <div style={{ fontSize: "10px", color: "var(--text-muted)", marginBottom: "6px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>Margem NOI por região</div>
              <div className="yield-row" style={{ marginBottom: "5px" }}>
                <div className="yield-label">Lisboa</div>
                <div className="yield-track"><div className="yield-fill" style={{ width: "69%", background: "#10b981" }}></div></div>
                <div className="yield-val" style={{ color: "#059669" }}>69%</div>
              </div>
              <div className="yield-row" style={{ marginBottom: "5px" }}>
                <div className="yield-label">Porto</div>
                <div className="yield-track"><div className="yield-fill" style={{ width: "64%", background: "#3b82f6" }}></div></div>
                <div className="yield-val" style={{ color: "#2563eb" }}>64%</div>
              </div>
              <div className="yield-row" style={{ marginBottom: "5px" }}>
                <div className="yield-label">Algarve</div>
                <div className="yield-track"><div className="yield-fill" style={{ width: "71%", background: "#10b981" }}></div></div>
                <div className="yield-val" style={{ color: "#059669" }}>71%</div>
              </div>
              <div className="yield-row" style={{ marginBottom: "0" }}>
                <div className="yield-label">Alentejo</div>
                <div className="yield-track"><div className="yield-fill" style={{ width: "38%", background: "#ef4444" }}></div></div>
                <div className="yield-val" style={{ color: "#dc2626" }}>38%</div>
              </div>
            </div>
          </div>
        </div>

        {/* Overdue payments */}
        <div className="card">
          <div className="card-head">
            <div><div className="card-title">Pagamentos em Atraso</div><div className="card-sub">Ativos com rendas vencidas</div></div>
            <span className="tag danger">8 ativos</span>
          </div>
          <table className="tbl">
            <thead>
              <tr><th>Ativo</th><th>Inquilino</th><th>Em falta</th><th>Estado</th></tr>
            </thead>
            <tbody>
              {[
                { code: "MOA-0055", client: "TechLisboa Lda", money: "28 400 €", status: "Crítico", type: "danger" },
                { code: "MOA-0031", client: "Retail Norte SA", money: "19 200 €", status: "Atraso", type: "warn" },
                { code: "MOA-0089", client: "GreenSpaces Lda", money: "16 750 €", status: "Atraso", type: "warn" },
                { code: "MOA-0017", client: "LogiPT SA", money: "12 100 €", status: "Atraso", type: "warn" },
                { code: "MOA-0104", client: "Alentejo Ind.", money: "9 800 €", status: "Atraso", type: "warn" },
                { code: "MOA-0122", client: "PortoCom Lda", money: "7 300 €", status: "Pendente", type: "blue" },
                { code: "MOA-0039", client: "HabitarBem SA", money: "5 100 €", status: "Pendente", type: "blue" },
                { code: "MOA-0077", client: "Arco Centro Lda", money: "3 350 €", status: "Pendente", type: "blue" },
              ].map(r => (
                <tr key={r.code}>
                  <td style={{ fontWeight: 600 }}>{r.code}</td>
                  <td style={{ color: "var(--text-secondary)" }}>{r.client}</td>
                  <td className="neg" style={{ fontWeight: 600 }}>{r.money}</td>
                  <td><span className={`tag ${r.type}`}>{r.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Row 2: Value vs Book | Returns | Equity sparkline */}
      <div className="row cols-2">
        {/* Appraisal vs Book */}
        <div className="card">
          <div className="card-head">
            <div><div className="card-title">Valor de Avaliação vs. Valor Contabilístico</div><div className="card-sub">Top ativos por mais-valia latente</div></div>
            <span className="tag purple">Equity oculto</span>
          </div>
          <div className="valbook-body">
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", fontSize: "9.5px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--text-muted)", padding: "4px 0 6px", borderBottom: "1px solid var(--border)" }}>
              <span>Ativo</span>
              <span style={{ textAlign: "right" }}>Avaliação</span>
              <span style={{ textAlign: "right" }}>V. Contab.</span>
              <span style={{ textAlign: "right" }}>Ratio / MV</span>
            </div>
            {[
              { name: "MOA-0042", sub: "Escritório · Lisboa", val: "9.2 M€", book: "7.4 M€", ratio: "1.24×", gain: "+1.8M€", type: "green" },
              { name: "MOA-0017", sub: "Logística · Porto", val: "7.8 M€", book: "5.9 M€", ratio: "1.32×", gain: "+1.9M€", type: "green" },
              { name: "MOA-0089", sub: "Comércio · Algarve", val: "6.4 M€", book: "5.1 M€", ratio: "1.25×", gain: "+1.3M€", type: "green" },
              { name: "MOA-0031", sub: "Habitação · Lisboa", val: "5.6 M€", book: "4.8 M€", ratio: "1.17×", gain: "+0.8M€", type: "green" },
              { name: "MOA-0104", sub: "Industrial · Centro", val: "4.1 M€", book: "4.4 M€", ratio: "0.93×", gain: "−0.3M€", type: "danger" },
            ].map(vb => (
              <div key={vb.name} className="vb-row" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr" }}>
                <div><div className="vb-name">{vb.name}</div><div className="vb-meta">{vb.sub}</div></div>
                <div style={{ textAlign: "right", fontWeight: 600 }}>{vb.val}</div>
                <div style={{ textAlign: "right", color: "var(--text-secondary)" }}>{vb.book}</div>
                <div style={{ textAlign: "right" }}>
                  <span className={`tag ${vb.type}`}>{vb.ratio}</span>
                  <div style={{ fontSize: "9.5px", color: vb.type === "green" ? "#059669" : "#dc2626", marginTop: "2px" }}>{vb.gain}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Total Return + Equity sparkline wrapper */}
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {/* Total Return gauges */}
          <div className="card">
            <div className="card-head">
              <div><div className="card-title">Retorno Total do Portfólio</div><div className="card-sub">Income return + apreciação de capital</div></div>
              <span className="tag green">Excelente</span>
            </div>
            <div className="gauge-strip">
              <div className="gauge-item">
                <div className="gauge-lbl">Income Return</div>
                <div className="gauge-val" style={{ color: "#059669" }}>4.8%</div>
                <div className="gauge-bar"><div className="gauge-bar-fill" style={{ width: "60%", background: "#10b981" }}></div></div>
                <div className="gauge-sub">cash-on-asset</div>
              </div>
              <div className="gauge-item">
                <div className="gauge-lbl">Capital CAGR</div>
                <div className="gauge-val" style={{ color: "#3b82f6" }}>3.9%</div>
                <div className="gauge-bar"><div className="gauge-bar-fill" style={{ width: "49%", background: "#3b82f6" }}></div></div>
                <div className="gauge-sub">5 anos</div>
              </div>
              <div className="gauge-item">
                <div className="gauge-lbl">Retorno Total</div>
                <div className="gauge-val" style={{ color: "#8b5cf6" }}>8.7%</div>
                <div className="gauge-bar"><div className="gauge-bar-fill" style={{ width: "87%", background: "#8b5cf6" }}></div></div>
                <div className="gauge-sub"><span className="return-label" style={{ background: "var(--accent-dim)", color: "#059669" }}>Excelente</span></div>
              </div>
              <div className="gauge-item">
                <div className="gauge-lbl">IMI / Ref.</div>
                <div className="gauge-val" style={{ color: "#f59e0b" }}>0.34%</div>
                <div className="gauge-bar"><div className="gauge-bar-fill" style={{ width: "17%", background: "#f59e0b" }}></div></div>
                <div className="gauge-sub">taxa efetiva</div>
              </div>
            </div>
          </div>

          {/* Equity / latent gain sparkline */}
          <div className="card" style={{ flex: 1 }}>
            <div className="card-head">
              <div><div className="card-title">Evolução da Mais-valia Latente</div><div className="card-sub">Avaliação − valor contabilístico</div></div>
            </div>
            <div className="spark-wrap">
              <div className="spark-big">38.2 M€</div>
              <div className="spark-sub">+4.1 M€ acumulado em 2025</div>
              <svg className="sparkline" height="46" viewBox="0 0 300 46">
                <defs>
                  <linearGradient id="sg3" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.15}/>
                    <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <path d="M0,38 L30,36 L60,34 L90,33 L120,30 L150,27 L180,23 L210,20 L240,16 L270,12 L300,8" fill="none" stroke="#8b5cf6" strokeWidth="2" strokeLinejoin="round"/>
                <path d="M0,38 L30,36 L60,34 L90,33 L120,30 L150,27 L180,23 L210,20 L240,16 L270,12 L300,8 L300,46 L0,46 Z" fill="url(#sg3)"/>
              </svg>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9.5px", color: "var(--text-muted)", marginTop: "3px" }}>
                <span>jan</span><span>fev</span><span>mar</span><span>abr</span><span>mai</span><span>jun</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState(0);

  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* Sidebar */}
      <aside className="relative w-48 shrink-0 flex flex-col pt-4 px-3 gap-1 bg-white">
        <div className="absolute top-0 right-0 w-[1px] h-full bg-emerald-500/10">
          <div style={{
            position: "absolute",
            top: "-120px",
            left: 0,
            width: "100%",
            height: "120px",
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

      {/* Main content */}
      <main className="flex-1 bg-neutral-50 overflow-hidden" style={{ position: "relative" }}>
        {/* Geral tab */}
        <div style={{ display: activeTab === 0 ? "block" : "none", height: "100%", overflow: "auto" }}>
          <GeralDashboard />
        </div>

        {/* Financeiro tab */}
        <div style={{ display: activeTab === 2 ? "block" : "none", height: "100%", overflow: "auto" }}>
          <FinanceiroDashboard />
        </div>

        {/* Other tabs */}
        {TABS.map((tab, i) => {
          if (i === 0 || i === 2) return null;
          return (
            <iframe
              key={tab.label}
              src={tab.embedUrl}
              className="w-full h-full border-0"
              style={{ display: activeTab === i ? "block" : "none" }}
              title={tab.label}
              loading="lazy"
              allowFullScreen={true}
            />
          );
        })}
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