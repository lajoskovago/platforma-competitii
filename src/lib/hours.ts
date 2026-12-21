/** Hours of the day as "HH:MM"; null start = 00:00, null end = 24:00. */
const start = (t: string | null | undefined) => (t ? t.slice(0, 5) : "00:00");
const end = (t: string | null | undefined) => (t ? t.slice(0, 5) : "24:00");

/** Whether two time windows of the same day overlap. */
export function hoursOverlap(
  aStart: string | null | undefined,
  aEnd: string | null | undefined,
  bStart: string | null | undefined,
  bEnd: string | null | undefined,
) {
  return start(aStart) < end(bEnd) && start(bStart) < end(aEnd);
}

/** "HH:MM" plus minutes, capped at 24:00. */
export function addMinutes(time: string, minutes: number) {
  const [h, m] = time.slice(0, 5).split(":").map(Number);
  const total = Math.min(h * 60 + m + minutes, 24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** "10:00–15:00", or "toată ziua". */
export function hoursLabel(s: string | null | undefined, e: string | null | undefined) {
  return s || e ? `${start(s)}–${end(e)}` : "toată ziua";
}
