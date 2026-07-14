"use client";

import { useState, useRef, DragEvent, ChangeEvent } from "react";

// ── Types ─────────────────────────────────────────────────────────────────────

interface ImportSummary {
  ownersProcessed: number;
  costCentersProcessed: number;
  developmentsProcessed: number;
  condominiumsProcessed: number;
  assetsProcessed: number;
  assetOwnersProcessed: number;
  appraisalsProcessed: number;
  energyCertificatesProcessed: number;
  assetDocumentsProcessed: number;
  assetAmenitiesProcessed: number;
  tenantsProcessed: number;
  leasesProcessed: number;
  leaseAssetsProcessed: number;
  leaseAssetBaseRentsProcessed: number;
  leaseDocumentsProcessed: number;
  rentBillingsProcessed: number;
  rowsSkipped: number;
}

interface ImportError {
  row: number;
  reason: string;
}

interface ImportResult {
  success: boolean;
  summary: ImportSummary;
  errors: ImportError[];
  durationMs: number;
}

interface EtlRun {
  runId: string;
  status: "RUNNING" | "SUCCESS" | "FAILED";
  triggeredBy: "SCHEDULE" | "MANUAL" | "WEBHOOK";
  startedAt: string;
  completedAt: string | null;
  errorMessage: string | null;
  rowsUpserted: Record<string, number> | null;
}

// ── Constants ─────────────────────────────────────────────────────────────────

// All API calls go through this app's server-side pass-through (see
// app/api/backend/[...path]/route.ts) so the API secret never reaches the browser.
const BACKEND = "/api/backend";

const SUMMARY_ITEMS: {
  label: string;
  key: keyof ImportSummary;
  warn?: boolean;
}[] = [
  { label: "Assets",       key: "assetsProcessed" },
  { label: "Owners",       key: "ownersProcessed" },
  { label: "Leases",       key: "leasesProcessed" },
  { label: "Tenants",      key: "tenantsProcessed" },
  { label: "Cost centers", key: "costCentersProcessed" },
  { label: "Developments", key: "developmentsProcessed" },
  { label: "Appraisals",   key: "appraisalsProcessed" },
  { label: "Rows skipped", key: "rowsSkipped", warn: true },
];

// ── Component ─────────────────────────────────────────────────────────────────

export default function ImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [networkError, setNetworkError] = useState<string | null>(null);

  // ETL state
  const [etlLoading, setEtlLoading] = useState(false);
  const [etlStatus, setEtlStatus] = useState<EtlRun | null>(null);
  const [etlError, setEtlError] = useState<string | null>(null);
  const [etlTriggered, setEtlTriggered] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  // ── File selection ──────────────────────────────────────────────────────────

  function selectFile(f: File) {
    setFile(f);
    setResult(null);
    setNetworkError(null);
  }

  function handleInputChange(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) selectFile(f);
  }

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragOver(true);
  }

  function handleDragLeave() {
    setIsDragOver(false);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) selectFile(f);
  }

  function handleZoneClick() {
    inputRef.current?.click();
  }

  // ── Import ──────────────────────────────────────────────────────────────────

  async function runImport() {
    if (!file) return;
    setLoading(true);
    setResult(null);
    setNetworkError(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch(`${BACKEND}/import/xlsx`, {
        method: "POST",
        body: formData,
      });
      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      const data: ImportResult = await res.json();
      setResult(data);
    } catch (err) {
      setNetworkError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  // ── ETL ─────────────────────────────────────────────────────────────────────

async function triggerEtl() {
    setEtlLoading(true);
    setEtlError(null);
    setEtlTriggered(false);

    try {
      const res = await fetch(`${BACKEND}/etl/trigger`, {
        method: "POST",
      });
      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error ?? `HTTP ${res.status}`);
      }
      setEtlTriggered(true);
      setTimeout(fetchEtlStatus, 800);
    } catch (err) {
      setEtlError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setEtlLoading(false);
    }
  }
  async function fetchEtlStatus() {
    try {
      const res = await fetch(`${BACKEND}/etl/status`);
      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: EtlRun = await res.json();
      setEtlStatus(data);
    } catch {
      // Status is optional — swallow errors silently
    }
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  const hasFile = !!file;
  const fileSizeKb = file ? (file.size / 1024).toFixed(1) : null;

  return (
    <div className="flex flex-col h-screen w-full bg-white overflow-hidden">

      {/* Header */}
      <header className="relative flex items-center gap-2.5 px-5 py-3 bg-white shrink-0 border-b border-green-500/30">
        <nav className="flex gap-0.5 bg-neutral-100 p-0.5 rounded-[10px]">
          <span className="px-3 py-1 rounded-[7px] text-[12px] bg-white text-neutral-900 font-medium shadow-sm">
            Import
          </span>
        </nav>
      </header>

      {/* Main */}
      <main className="flex-1 min-h-0 overflow-auto bg-neutral-50 flex flex-col items-center justify-start px-6 py-10">
        <div className="w-full max-w-[620px] flex flex-col gap-8">

          {/* ── Excel import section ── */}
          <section className="flex flex-col gap-5">
            <div>
              <p className="text-[15px] font-medium text-neutral-900">Import Excel</p>
              <p className="text-[13px] text-neutral-500 mt-0.5">
                Upload a .xlsx or .xls file to populate the database.
              </p>
            </div>

            {/* Drop zone */}
            <div
              onClick={handleZoneClick}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={[
                "flex flex-col items-center justify-center gap-3 rounded-xl border cursor-pointer transition-all px-6 py-12",
                hasFile
                  ? "border-green-500 bg-green-50 border-solid"
                  : isDragOver
                  ? "border-green-400 bg-green-50 border-dashed"
                  : "border-neutral-200 bg-white border-dashed hover:border-green-400 hover:bg-green-50",
              ].join(" ")}
            >
              <div
                className={[
                  "w-10 h-10 rounded-[10px] flex items-center justify-center",
                  hasFile ? "bg-green-100" : "bg-neutral-100",
                ].join(" ")}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={hasFile ? "#16a34a" : "#737373"} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                  <polyline points="10 9 9 9 8 9" />
                </svg>
              </div>

              {hasFile ? (
                <>
                  <p className="text-[13px] font-medium text-green-700">{file!.name}</p>
                  <p className="text-[12px] text-neutral-400">{fileSizeKb} KB</p>
                </>
              ) : (
                <>
                  <p className="text-[13px] text-neutral-600">
                    Drop your file here or{" "}
                    <span className="text-green-700 font-medium">browse</span>
                  </p>
                  <p className="text-[12px] text-neutral-400">Accepts .xlsx and .xls</p>
                </>
              )}

              <input ref={inputRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={handleInputChange} />
            </div>

            {/* Import button */}
            <button
              onClick={runImport}
              disabled={!hasFile || loading}
              className={[
                "w-full flex items-center justify-center gap-2 py-2.5 rounded-[8px] text-[13px] font-medium transition-all",
                !hasFile || loading
                  ? "bg-neutral-200 text-neutral-400 cursor-not-allowed"
                  : "bg-neutral-900 text-white hover:bg-neutral-700 cursor-pointer",
              ].join(" ")}
            >
              {loading ? (
                <><Spinner />Importing...</>
              ) : (
                <><UploadIcon />Import to database</>
              )}
            </button>

            {networkError && <NetworkErrorCard message={networkError} />}
            {result && <ResultCard result={result} />}
          </section>

          {/* ── Divider ── */}
          <div className="border-t border-neutral-200" />

          {/* ── ETL section ── */}
          <section className="flex flex-col gap-5">
            <div>
              <p className="text-[15px] font-medium text-neutral-900">ETL pipeline</p>
              <p className="text-[13px] text-neutral-500 mt-0.5">
                Manually trigger the nightly ETL job to rebuild the reporting warehouse.
              </p>
            </div>

            {/* Trigger button + status row */}
            <div className="flex items-center gap-3">
              <button
                onClick={triggerEtl}
                disabled={etlLoading}
                className={[
                  "flex items-center gap-2 px-4 py-2.5 rounded-[8px] text-[13px] font-medium transition-all",
                  etlLoading
                    ? "bg-neutral-200 text-neutral-400 cursor-not-allowed"
                    : "bg-neutral-900 text-white hover:bg-neutral-700 cursor-pointer",
                ].join(" ")}
              >
                {etlLoading ? (
                  <><Spinner />Running ETL...</>
                ) : (
                  <><PlayIcon />Run ETL now</>
                )}
              </button>

              <button
                onClick={fetchEtlStatus}
                className="flex items-center gap-1.5 px-3 py-2.5 rounded-[8px] text-[13px] font-medium text-neutral-600 bg-white border border-neutral-200 hover:bg-neutral-50 transition-all cursor-pointer"
              >
                <RefreshIcon />
                Check status
              </button>
            </div>

            {/* ETL error */}
            {etlError && (
              <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
                <div className="flex items-center gap-2.5 px-4 py-3 bg-red-50 border-b border-neutral-100">
                  <div className="w-2 h-2 rounded-full bg-red-500 flex-shrink-0" />
                  <span className="text-[13px] font-medium text-red-700">Could not reach the ETL server</span>
                </div>
                <div className="p-4">
                  <div className="flex items-start gap-2.5 px-3 py-2 bg-red-50 rounded-[6px]">
                    <span className="text-[12px] text-red-900 leading-relaxed">
                      Make sure the API server is reachable. {etlError}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* ETL triggered confirmation */}
            {etlTriggered && !etlError && (
              <div className="flex items-center gap-2.5 px-4 py-3 bg-green-50 border border-green-200 rounded-xl">
                <div className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0" />
                <span className="text-[13px] text-green-700 font-medium">
                  ETL job started — running in the background
                </span>
              </div>
            )}

            {/* ETL last run status */}
            {etlStatus && <EtlStatusCard run={etlStatus} />}
          </section>

        </div>
      </main>
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function EtlStatusCard({ run }: { run: EtlRun }) {
  const isSuccess = run.status === "SUCCESS";
  const isFailed  = run.status === "FAILED";
  const isRunning = run.status === "RUNNING";

  const statusColor = isSuccess ? "bg-green-500" : isFailed ? "bg-red-500" : "bg-amber-400";
  const statusBg    = isSuccess ? "bg-green-50"  : isFailed ? "bg-red-50"  : "bg-amber-50";
  const statusText  = isSuccess ? "text-green-700" : isFailed ? "text-red-700" : "text-amber-700";
  const statusLabel = isSuccess ? "Completed successfully" : isFailed ? "Failed" : "Running…";

  const duration =
    run.completedAt
      ? ((new Date(run.completedAt).getTime() - new Date(run.startedAt).getTime()) / 1000).toFixed(1) + "s"
      : null;

  const rows = run.rowsUpserted
    ? Object.entries(run.rowsUpserted).filter(([, v]) => v > 0)
    : [];

  return (
    <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
      <div className={`flex items-center gap-2.5 px-4 py-3 border-b border-neutral-100 ${statusBg}`}>
        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${statusColor} ${isRunning ? "animate-pulse" : ""}`} />
        <span className={`text-[13px] font-medium ${statusText}`}>
          Last run — {statusLabel}
        </span>
        {duration && (
          <span className="text-[12px] text-neutral-400 ml-auto">{duration}</span>
        )}
      </div>

      <div className="px-4 py-3 flex flex-col gap-2">
        <div className="flex gap-4 text-[12px] text-neutral-500">
          <span>Triggered by <span className="font-medium text-neutral-700">{run.triggeredBy}</span></span>
          <span>Started <span className="font-medium text-neutral-700">{new Date(run.startedAt).toLocaleString()}</span></span>
        </div>

        {run.errorMessage && (
          <div className="flex items-start gap-2.5 px-3 py-2 bg-red-50 rounded-[6px] mt-1">
            <span className="text-[12px] text-red-900 leading-relaxed">{run.errorMessage}</span>
          </div>
        )}

        {rows.length > 0 && (
          <div className="grid grid-cols-2 gap-px bg-neutral-100 rounded-[8px] overflow-hidden mt-1">
            {rows.map(([table, count]) => (
              <div key={table} className="bg-white px-3 py-2">
                <p className="text-[11px] uppercase tracking-wider text-neutral-400 mb-0.5">
                  {table.replace(/_/g, " ")}
                </p>
                <p className="text-[16px] font-medium text-green-700">{count.toLocaleString()}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ResultCard({ result }: { result: ImportResult }) {
  const dur = (result.durationMs / 1000).toFixed(2) + "s";
  return (
    <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
      <div className={`flex items-center gap-2.5 px-4 py-3 border-b border-neutral-100 ${result.success ? "bg-green-50" : "bg-red-50"}`}>
        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${result.success ? "bg-green-500" : "bg-red-500"}`} />
        <span className={`text-[13px] font-medium ${result.success ? "text-green-700" : "text-red-700"}`}>
          {result.success ? "Import completed successfully" : "Import failed"}
        </span>
        <span className="text-[12px] text-neutral-400 ml-auto">{dur}</span>
      </div>

      <div className="grid grid-cols-2 gap-px bg-neutral-100">
        {SUMMARY_ITEMS.map(({ label, key, warn }) => {
          const value = result.summary[key];
          const isWarnActive = warn && value > 0;
          return (
            <div key={key} className="bg-white px-4 py-3">
              <p className="text-[11px] uppercase tracking-wider text-neutral-400 mb-1">{label}</p>
              <p className={`text-[20px] font-medium ${isWarnActive ? "text-red-600" : warn ? "text-neutral-400" : "text-green-700"}`}>
                {value}
              </p>
            </div>
          );
        })}
      </div>

      {result.errors.length > 0 && (
        <div className="flex flex-col gap-2 p-4">
          {result.errors.map((err, i) => (
            <div key={i} className="flex items-start gap-2.5 px-3 py-2 bg-red-50 rounded-[6px]">
              <span className="text-[11px] font-medium text-red-600 whitespace-nowrap pt-px">Row {err.row}</span>
              <span className="text-[12px] text-red-900 leading-relaxed">{err.reason}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function NetworkErrorCard({ message }: { message: string }) {
  return (
    <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
      <div className="flex items-center gap-2.5 px-4 py-3 bg-red-50 border-b border-neutral-100">
        <div className="w-2 h-2 rounded-full bg-red-500 flex-shrink-0" />
        <span className="text-[13px] font-medium text-red-700">Could not reach the API</span>
      </div>
      <div className="p-4">
        <div className="flex items-start gap-2.5 px-3 py-2 bg-red-50 rounded-[6px]">
          <span className="text-[12px] text-red-900 leading-relaxed">
            Make sure the API is reachable. {message}
          </span>
        </div>
      </div>
    </div>
  );
}

function Spinner() {
  return (
    <svg className="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeOpacity="0.3" />
      <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="5 3 19 12 5 21 5 3" />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 4 23 10 17 10" />
      <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
    </svg>
  );
}