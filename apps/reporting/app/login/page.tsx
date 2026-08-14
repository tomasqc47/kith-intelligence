"use client";

import { FormEvent, Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!password || loading) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error ?? `HTTP ${res.status}`);
      }
      const from = searchParams.get("from");
      router.replace(from && from.startsWith("/") ? from : "/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-center justify-center h-screen w-full bg-neutral-50">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-5 w-full max-w-[340px] bg-white rounded-xl border border-neutral-200 px-6 py-8 shadow-sm"
      >
        <div className="flex flex-col gap-1">
          <span className="text-[15px] tracking-tight">
            <span className="font-semibold text-neutral-900">Meridian</span>{" "}
            <span className="text-green-700 font-semibold">Intelligence</span>
          </span>
          <p className="text-[13px] text-neutral-500">
            Enter the password to continue.
          </p>
        </div>

        <input
          type="password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          className="w-full px-3 py-2.5 rounded-[8px] border border-neutral-200 text-[13px] text-neutral-900 placeholder:text-neutral-400 outline-none focus:border-green-500 transition-colors"
        />

        {error && (
          <div className="flex items-center gap-2.5 px-3 py-2 bg-red-50 rounded-[6px]">
            <div className="w-2 h-2 rounded-full bg-red-500 flex-shrink-0" />
            <span className="text-[12px] text-red-900">{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={!password || loading}
          className={[
            "w-full py-2.5 rounded-[8px] text-[13px] font-medium transition-all",
            !password || loading
              ? "bg-neutral-200 text-neutral-400 cursor-not-allowed"
              : "bg-neutral-900 text-white hover:bg-neutral-700 cursor-pointer",
          ].join(" ")}
        >
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
