"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";

const NAV_ITEMS = [
  { label: "Dashboard", path: "/dashboard" },
  { label: "AI", path: "/ai" },
  { label: "Map", path: "/map" },
];

export default function PlatformLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="flex flex-col h-screen w-full bg-white overflow-hidden">
      {/* Header with border opacity increased to 30% for a less subtle accent */}
      <header className="relative flex items-center gap-2.5 px-5 py-3 bg-white shrink-0 border-b border-green-500/30">
        <div className="flex items-center gap-2">
          <span className="text-[13px] tracking-tight">
            <span className="font-semibold text-neutral-900">Meridian</span>{" "}
            <span className="text-green-700 font-semibold">Intelligence</span>
          </span>
        </div>

        <div className="w-px h-3 bg-neutral-200" />

        <nav className="flex gap-0.5 bg-neutral-100 p-0.5 rounded-[10px]">
          {NAV_ITEMS.map((tab) => {
            const active = pathname.startsWith(tab.path);

            return (
              <Link
                key={tab.label}
                href={tab.path}
                className={`px-3 py-1 rounded-[7px] text-[12px] transition-all no-underline ${
                  active
                    ? "bg-white text-neutral-900 font-medium shadow-sm"
                    : "text-neutral-400 hover:text-neutral-600"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 min-h-0 overflow-auto">
        {children}
      </main>
    </div>
  );
}