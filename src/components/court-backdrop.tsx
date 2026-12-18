import { CourtLines } from "@/components/court-lines";

/** The login page's quiet court lines, fixed behind the whole page (the content scrolls over it). */
export function CourtBackdrop({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`pointer-events-none fixed inset-0 -z-10 ${className}`}>
      <CourtLines className="h-full w-full opacity-70" />
    </div>
  );
}
