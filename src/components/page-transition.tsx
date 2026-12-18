import { ViewTransition, type ReactNode } from "react";

/**
 * Soft page change: the old page fades out quickly, the new one fades in and rises a few
 * pixels (CSS in globals.css: .page-in / .page-out). Used as the route template, which
 * remounts on every navigation; refreshes (live scores) and filter changes don't animate.
 * Browsers without view transitions, and "reduce motion", simply switch pages.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page-in" exit="page-out" default="none">
      {children}
    </ViewTransition>
  );
}
