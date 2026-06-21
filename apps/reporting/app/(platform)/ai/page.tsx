"use client";

import { useChat } from "@ai-sdk/react";
import { useState, useRef, useEffect } from "react";
import Map from "../components/map";
import ReactMarkdown from 'react-markdown';
import { useChatContext } from "../context/chatContext";

function NeuralCore({ size = 40 }: { size?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const S = size * 2;
    canvas.width = S;
    canvas.height = S;
    const CX = S / 2, CY = S / 2;
    let t = 0;

    function breath(t: number) {
      return (Math.sin(t - Math.PI / 2) + 1) / 2;
    }

    const HAZES = Array.from({ length: 5 }, (_, i) => ({
      phase: (i / 5) * Math.PI * 2,
      ox: (Math.random() - 0.5) * S * 0.13,
      oy: (Math.random() - 0.5) * S * 0.13,
      rx: S * 0.09 + Math.random() * S * 0.06,
      ry: S * 0.075 + Math.random() * S * 0.05,
      rot: Math.random() * Math.PI,
      shade: i / 4,
    }));

    function drawNebula(bv: number) {
      const baseR = S * 0.13 + bv * S * 0.067;
      const density = 0.55 + (1 - bv) * 0.25;

      const outer = ctx.createRadialGradient(CX, CY, 0, CX, CY, baseR + S * 0.083);
      outer.addColorStop(0,   `rgba(34,197,94,${density * 0.6})`);
      outer.addColorStop(0.35,`rgba(34,197,94,${density})`);
      outer.addColorStop(0.7, `rgba(22,163,74,${density * 0.3})`);
      outer.addColorStop(1,   'rgba(34,197,94,0)');
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = outer;
      ctx.beginPath();
      ctx.arc(CX, CY, baseR + S * 0.083, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      HAZES.forEach(h => {
        const drift = t * 0.45 + h.phase;
        const px = CX + h.ox + Math.sin(drift) * S * 0.09;
        const py = CY + h.oy + Math.cos(drift * 0.7) * S * 0.09;
        const sc = 0.9 + bv * 0.2;
        ctx.save();
        ctx.globalAlpha = 0.42 + bv * 0.18;
        ctx.globalCompositeOperation = 'source-over';
        ctx.translate(px, py);
        ctx.rotate(h.rot + drift * 0.18);
        ctx.scale(sc, sc * 0.75);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, h.rx);
        const greens: [string, string][] = [
          ['rgba(40,210,80,0.85)',  'rgba(20,160,60,0.35)'],
          ['rgba(20,180,90,0.85)',  'rgba(10,130,60,0.35)'],
          ['rgba(60,220,120,0.85)', 'rgba(30,170,80,0.35)'],
          ['rgba(10,160,70,0.85)',  'rgba(5,110,45,0.35)'],
          ['rgba(80,230,100,0.85)', 'rgba(40,180,70,0.35)'],
        ];
        const [c0, c1] = greens[Math.round(h.shade * 4)];
        g.addColorStop(0,    c0);
        g.addColorStop(0.55, c1);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, 0, h.rx, h.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    function drawNucleus(bv: number) {
      for (let ring = 3; ring >= 0; ring--) {
        const flicker = Math.sin(t * 8 + ring * 1.7) * 0.5 + 0.5;
        const r = (3 - ring) * S * 0.025 + S * 0.033 + bv * S * 0.05;
        const alpha = (0.6 + flicker * 0.4) * (0.75 + bv * 0.25);
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const g = ctx.createRadialGradient(CX, CY, 0, CX, CY, r + S * 0.058);
        if (ring === 0) {
          g.addColorStop(0, `rgba(160,255,160,${alpha})`);
          g.addColorStop(0.35, `rgba(80,220,120,${alpha * 0.6})`);
        } else if (ring === 1) {
          g.addColorStop(0, `rgba(60,230,100,${alpha * 0.6})`);
          g.addColorStop(0.35, `rgba(30,180,70,${alpha * 0.2})`);
        } else {
          g.addColorStop(0, `rgba(120,255,150,${alpha * 0.7})`);
          g.addColorStop(0.35, `rgba(60,200,100,${alpha * 0.25})`);
        }
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(CX, CY, r + S * 0.058, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    function frame() {
      ctx.clearRect(0, 0, S, S);
      t += 0.012;
      const bv = breath(t * 0.7);
      drawNebula(bv);
      drawNucleus(bv);
      animRef.current = requestAnimationFrame(frame);
    }

    animRef.current = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(animRef.current);
  }, [size]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size, display: 'block', flexShrink: 0 }}
    />
  );
}

const PROMPT_CHIPS = [
  "Que ativos estão vagos??",
  "Que rendas expiram este mês?",
  "Ativos com maior rendimento",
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

export default function AIClient() {
  const { messages, sendMessage, status, stop} = useChatContext();
  const [input, setInput] = useState("");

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
    <div className="flex flex-col h-full bg-white font-sans overflow-hidden">
      <div className="flex-1 overflow-y-auto">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-2 px-6 pb-16">
            <NeuralCore size={140} />
            <p className="text-[11px] font-semibold tracking-[0.25em] text-neutral-300 uppercase -mt-1">KATI</p>
            <p className="text-[13px] text-neutral-400 text-center max-w-[260px] leading-relaxed mt-10">
             Núcleo de inteligência sincronizado com o ritmo do portefólio.
            </p>
            <div className="flex flex-wrap gap-1.5 justify-center max-w-sm mt-6">
              {PROMPT_CHIPS.map((chip) => (
                <button
                  key={chip}
                  onClick={() => {
                    setInput(chip);
                    textareaRef.current?.focus();
                  }}
                  className="px-3.5 py-1.5 border border-green-100 rounded-full text-[12px] text-green-700 bg-green-50 font-medium hover:bg-green-100 transition-colors"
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

  return (
    <div key={m.id} className={`flex gap-4 px-6 items-start ${isUser ? "justify-end" : ""}`}>
      {!isUser && <NeuralCore size={48} />}

      <div className={`max-w-[75%] px-4 py-3 rounded-2xl ${
        isUser
          ? "bg-neutral-100 text-neutral-700"
          : ""
      }`}>

        {m.parts.map((part, i) => {
          const p = part as any;

          // 1. TEXT
          if (p.type === 'text') {
            return (
              <div key={i} className="text-[14px] leading-[1.7] text-neutral-800 prose-sm prose-green">
                <ReactMarkdown>{p.text}</ReactMarkdown>
              </div>
            );
          }

          // 2. LOADING — tool call in progress (state: "input-available" or absent output)
          if (p.type?.startsWith('tool-') && p.state !== 'output-available') {
            return (
              <div key={i} className="flex items-center gap-2 text-[12px] text-green-500 italic py-2">
                <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
                A conectar com o seu portefólio...
              </div>
            );
          }

          // 3. MAP RESULT
          if (p.type === 'tool-getAssetLocations' && p.state === 'output-available') {
            const result = p.output;
            if (result?.type === 'map') {
              return (
                <div key={i} className="mt-4 mb-2 rounded-xl overflow-hidden h-72 w-full border border-neutral-100 shadow-sm relative z-0">
                  <Map assets={result.assets} />
                </div>
              );
            }
          }

          return null;
        })}
      </div>
    </div>
  );
})}
            {isLoading && (
              <div className="flex gap-4 px-6 items-start">
                <NeuralCore size={48} />
                <div className="mt-2 flex gap-1">
                  <span className="w-1 h-1 bg-green-400 rounded-full animate-bounce [animation-delay:0ms]" />
                  <span className="w-1 h-1 bg-green-400 rounded-full animate-bounce [animation-delay:150ms]" />
                  <span className="w-1 h-1 bg-green-400 rounded-full animate-bounce [animation-delay:300ms]" />
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      <div className="shrink-0 px-4 pt-3 pb-4 bg-white border-t border-neutral-100">
        <div className="relative rounded-full p-[2px]">
          <div className="absolute inset-0 rounded-full overflow-hidden pointer-events-none">
            <div className="absolute inset-0 rounded-full border border-green-400/40" />
            <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent_0%,#22c55e_40%,#86efac_55%,#22c55e_70%,transparent_100%)] blur-[2px] w-[120px] animate-beam-travel" />
          </div>
          <div className="relative flex items-end gap-2 bg-white rounded-full px-5 py-2 border border-transparent">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKey}
              placeholder="Pergunte sobre o seu portefólio…"
              className="flex-1 bg-transparent border-none outline-none resize-none text-[14px] text-neutral-900 leading-relaxed max-h-[120px] py-1"
              rows={1}
            />
            {isLoading ? (
  <button
    onClick={() => stop()}
    className="w-8 h-8 rounded-full bg-green-500 text-white flex items-center justify-center shrink-0"
  >
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
      <rect x="1" y="1" width="8" height="8" rx="1.5" fill="currentColor"/>
    </svg>
  </button>
) : (
  <button onClick={submit} className="w-8 h-8 rounded-full bg-green-600 text-white flex items-center justify-center shrink-0">
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <path d="M7 12V2M7 2L3 6M7 2L11 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  </button>
)}
          </div>
        </div>
      </div>

      <style>{`
        .animate-beam-travel { animation: beam-travel 2.8s linear infinite; }
        @keyframes beam-travel { 0% { transform: translateX(-120px); } 100% { transform: translateX(calc(100vw)); } }
        @keyframes fadeWord { from { opacity: 0; transform: translateY(3px); } to { opacity: 1; transform: translateY(0); } }
        .prose-sm p { margin-bottom: 0.75rem; }
.prose-sm p:last-child { margin-bottom: 0; }
.prose-sm strong { font-weight: 600; color: #171717; }
      `}</style>
    </div>
  );
}