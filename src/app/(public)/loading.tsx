/** Shown while a public page loads: grey placeholders shaped like a title and game cards. */
export default function PublicLoading() {
  return (
    <div aria-busy="true" aria-label="Se încarcă…" className="animate-pulse">
      <div className="h-9 w-56 rounded-lg bg-slate-200" />
      <div className="mt-2 h-4 w-72 max-w-full rounded bg-slate-200" />
      <div className="mt-6 flex gap-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-8 w-16 rounded-full bg-slate-200" />
        ))}
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex justify-between">
              <div className="h-4 w-32 rounded bg-slate-200" />
              <div className="h-5 w-12 rounded bg-slate-200" />
            </div>
            {[0, 1].map((j) => (
              <div key={j} className="mt-3 flex items-center gap-3">
                <div className="h-8 w-8 rounded-full bg-slate-200" />
                <div className="h-4 flex-1 rounded bg-slate-200" />
                <div className="h-6 w-8 rounded bg-slate-200" />
              </div>
            ))}
            <div className="mt-4 h-3 w-40 rounded bg-slate-100" />
          </div>
        ))}
      </div>
    </div>
  );
}
