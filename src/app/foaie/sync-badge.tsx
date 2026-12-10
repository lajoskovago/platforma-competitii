export function SyncBadge({ online, pending }: { online: boolean; pending: number }) {
  if (pending > 0) {
    return (
      <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-semibold text-slate-900">
        {online ? `Se trimit ${pending}…` : `Fără semnal · ${pending} în așteptare`}
      </span>
    );
  }
  return online ? (
    <span className="text-[11px] text-emerald-400">● sincronizat</span>
  ) : (
    <span className="rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-semibold">Fără semnal</span>
  );
}
