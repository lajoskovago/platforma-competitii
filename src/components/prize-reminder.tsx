"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { forgetPrize, listPrizes, type SavedPrize } from "@/app/arena/prize-store";

const MEDAL = ["🥇", "🥈", "🥉"];

/**
 * "Your prize" bar at the top of every page, for 3 hours after winning in the arena:
 * the code is right there (works offline too), tap opens the game page with the full code.
 */
export function PrizeReminder() {
  const [prizes, setPrizes] = useState<SavedPrize[]>([]);
  useEffect(() => {
    const read = () => setPrizes(listPrizes());
    read();
    window.addEventListener("fivecourt-prizes", read);
    window.addEventListener("storage", read);
    const t = setInterval(read, 60_000);
    return () => {
      window.removeEventListener("fivecourt-prizes", read);
      window.removeEventListener("storage", read);
      clearInterval(t);
    };
  }, []);
  if (!prizes.length) return null;
  return (
    <div className="space-y-px">
      {prizes.map((p) => (
        <div key={p.sessionId} className="flex items-center gap-3 bg-court-orange-strong px-4 py-2 text-white">
          <span aria-hidden className="text-2xl">
            {MEDAL[p.place - 1] ?? "🏆"}
          </span>
          <Link href={`/arena/${p.pin}`} className="min-w-0 flex-1">
            <span className="block truncate text-xs font-semibold text-white/85">
              Premiul tău · locul {p.place} · {p.title}
            </span>
            <span className="text-lg font-extrabold tracking-[0.2em] tabular-nums">{p.code}</span>
            <span className="ml-2 text-xs font-semibold text-white/85 underline">arată la standul de premii →</span>
          </Link>
          <button
            type="button"
            onClick={() => confirm("Ați ridicat premiul? Codul nu mai apare pe acest telefon.") && forgetPrize(p.sessionId)}
            aria-label="Am ridicat premiul"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl text-white/80 hover:bg-white/15"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
