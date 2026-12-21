"use client";

import { useEffect, useState } from "react";

/** Photo grid; tap a photo to see it large, swipe/arrow to the next one. */
export function Lightbox({ photos }: { photos: { id: string; url: string }[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const [touchX, setTouchX] = useState<number | null>(null);
  const go = (d: number) => setOpen((i) => (i == null ? i : (i + d + photos.length) % photos.length));

  useEffect(() => {
    if (open == null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- go only uses the setter
  }, [open]);

  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {photos.map((p, i) => (
          <button key={p.id} type="button" onClick={() => setOpen(i)} className="overflow-hidden rounded-xl bg-slate-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt="" className="aspect-square w-full object-cover transition hover:scale-[1.03]" loading="lazy" />
          </button>
        ))}
      </div>
      {open != null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90"
          onClick={() => setOpen(null)}
          onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (touchX == null) return;
            const dx = e.changedTouches[0].clientX - touchX;
            if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
            setTouchX(null);
          }}
          role="dialog"
          aria-modal
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photos[open].url} alt="" className="max-h-[90dvh] max-w-[95vw] object-contain" onClick={(e) => e.stopPropagation()} />
          <span className="absolute top-4 left-4 text-sm text-white/80">
            {open + 1} / {photos.length}
          </span>
          <button type="button" className="absolute top-3 right-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-xl text-white" aria-label="Închide">
            ✕
          </button>
          {photos.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  go(-1);
                }}
                className="absolute left-2 hidden h-12 w-12 items-center justify-center rounded-full bg-white/15 text-2xl text-white sm:flex"
                aria-label="Poza anterioară"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  go(1);
                }}
                className="absolute right-2 hidden h-12 w-12 items-center justify-center rounded-full bg-white/15 text-2xl text-white sm:flex"
                aria-label="Poza următoare"
              >
                ›
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}
