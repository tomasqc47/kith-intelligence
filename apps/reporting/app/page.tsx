"use client";

import { useChat } from "@ai-sdk/react";
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import KithLogo from "./components/kithLogo";
import Map from "./components/map";

const PROMPT_CHIPS = [
  "Which units are vacant?",
  "Leases expiring this quarter",
  "Overdue payments",
  "Top assets by yield",
];

function StreamingText({ text }: { text: string }) {
  const words = text.split(" ");
  return (
    <>
      {words.map((word, i) => (
        <span
          key={i}
          className="inline"
          style={{
            animation: "fadeWord 0.4s ease forwards",
            opacity: 0,
            animationDelay: `${i * 0.05}s`,
          }}
        >
          {word}{" "}
        </span>
      ))}
    </>
  );
}

export default function ReportingChat() {
  const { messages, sendMessage, status } = useChat();
  const router = useRouter();

  const [input, setInput] = useState("");
  const [focused, setFocused] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const isLoading = status !== "ready";

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 120) + "px";
  }, [input]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const submit = () => {
    if (!input.trim() || isLoading) return;
    sendMessage({ text: input });
    setInput("");
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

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
                tab.label === "AI"
                  ? "bg-white text-neutral-900 font-medium shadow-sm"
                  : "text-neutral-400 hover:text-neutral-600"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-2 px-6 pb-16 translate-y-10">
            <KithLogo size={72} className="mb-2 translate-y-3" />
            <p className="text-[13px] text-neutral-400 text-center max-w-[260px] leading-relaxed">
              Ask anything about your portfolio — vacancy, rent, leases,
              appraisals.
            </p>
            <div className="flex flex-wrap gap-1.5 justify-center max-w-sm mt-4">
              {PROMPT_CHIPS.map((chip) => (
                <button
                  key={chip}
                  onClick={() => {
                    setInput(chip);
                    textareaRef.current?.focus();
                  }}
                  className="px-3.5 py-1.5 border border-green-100 rounded-full text-[12px] text-green-700 bg-green-50 font-medium hover:bg-green-100 hover:border-green-200 transition-colors leading-none"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-6 py-7">
           {messages.map((m) => {
  const isUser = m.role === "user";

  const text =
    m.parts
      ?.filter((p: any) => p.type === "text")
      .map((p: any) => p.text)
      .join("") ??
    (m as any).content ??
    "";

  return isUser ? (
    <div key={m.id} className="flex justify-end px-6">
      <p className="max-w-[75%] text-[14px] leading-[1.7] text-neutral-600 whitespace-pre-wrap">
        {text}
      </p>
    </div>
  ) : (
    <div key={m.id} className="flex gap-3 px-6 items-start">
  <KithLogo size={28} />

 <div className="max-w-[68%] flex flex-col gap-3">
  {m.parts?.map((p: any, i: number) => {
    const isMapTool =
      p.type === "tool-result" ||
      p.type === "tool_result" ||
      p.type === "tool-getAssetLocations";

    if (!isMapTool) return null;

    const raw =
      p.output ??
      p.result ??
      p.value ??
      (p as any)?.toolResult ??
      p;

    if (!raw) return null;

    let data: any = raw;
    if (typeof data === "string") {
      try {
        data = JSON.parse(data);
      } catch {
        return null;
      }
    }

    if (data?.type === "map" && Array.isArray(data.assets)) {
      return (
        <div
          key={i}
          className="rounded-xl overflow-hidden border border-neutral-200"
          style={{ height: 240, width: 400 }}
        >
          <Map
            assets={data.assets}
            zoom={10}
            center={[-8.6, 41.15]}
          />
        </div>
      );
    }

    return null;
  })}



  {text ? (
    <p className="text-[14px] leading-[1.7] text-neutral-800">
      <StreamingText text={text} />
    </p>
  ) : null}
</div>
</div>
  );
})}

            {isLoading && (
              <div className="flex gap-3 px-6 items-start">
                <KithLogo size={28} />
                <div className="mt-2 flex gap-1">
                  <span className="w-1.5 h-1.5 bg-neutral-300 rounded-full animate-bounce [animation-delay:0ms]" />
                  <span className="w-1.5 h-1.5 bg-neutral-300 rounded-full animate-bounce [animation-delay:150ms]" />
                  <span className="w-1.5 h-1.5 bg-neutral-300 rounded-full animate-bounce [animation-delay:300ms]" />
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Input */}
      <div className="shrink-0 px-4 pt-3 pb-4 bg-white border-t border-neutral-100">
        <div className="relative rounded-full p-[2px]">
          {focused && (
            <div className="absolute inset-0 rounded-full overflow-hidden pointer-events-none">
              <div className="absolute inset-0 rounded-full border border-green-400/40" />
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: "-120px",
                  height: "100%",
                  width: "120px",
                  background:
                    "linear-gradient(90deg, transparent 0%, #22c55e 40%, #86efac 55%, #22c55e 70%, transparent 100%)",
                  filter: "blur(2px)",
                  animation: "beam-travel 2.8s linear infinite",
                }}
              />
            </div>
          )}

          <div
            className={`relative flex items-end gap-2 bg-white rounded-full px-5 py-2 border transition-colors ${
              focused ? "border-transparent" : "border-neutral-200"
            }`}
          >
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKey}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder="Ask about your portfolio…"
              disabled={isLoading}
              rows={1}
              className="flex-1 bg-transparent border-none outline-none resize-none text-[14px] text-neutral-900 placeholder:text-neutral-300 leading-relaxed max-h-[120px] font-sans disabled:opacity-50 py-1"
            />

            <button
              onClick={submit}
              disabled={isLoading || !input.trim()}
              className="w-8 h-8 mb-0.5 rounded-full bg-green-700 text-white flex items-center justify-center shrink-0 hover:bg-green-800 disabled:bg-neutral-200 transition-colors"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path
                  d="M7 12V2M7 2L3 6M7 2L11 6"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>
        </div>

        <p className="text-center text-[11px] text-neutral-300 mt-2">
          Connected to your portfolio ·{" "}
          <span className="text-green-400">live data</span>
        </p>
      </div>

      <style>{`
        @keyframes beam-travel {
          0% { transform: translateX(0); }
          100% { transform: translateX(calc(100vw + 300px)); }
        }
        @keyframes fadeWord {
          from { opacity: 0; transform: translateY(3px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}