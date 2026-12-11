"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { browserSupabase } from "@/lib/supabase/browser";
import { newId, type Sheet, type SheetEvent, type SheetPlayer } from "@/lib/scoresheet";

export type SheetData = { sheet: Sheet; players: SheetPlayer[]; events: SheetEvent[] };
export type NewEvent = Omit<SheetEvent, "id" | "sheet_id" | "at" | "period" | "minute"> & { period?: number; minute?: number | null };

const POLL_MS = 3000;

/**
 * The sheet as the server holds it, refreshed every few seconds (another official
 * may be keeping it on another phone), plus the actions this device recorded that
 * the server has not confirmed yet. Those are kept in the browser's storage and
 * resent until they arrive: the id comes from the device, so a resend never
 * creates a duplicate.
 */
export function useSheet(initial: SheetData) {
  const sheetId = initial.sheet.id;
  const storeKey = `foaie:${sheetId}:pending`;
  const supabase = useMemo(() => browserSupabase(), []);
  const [data, setData] = useState(initial);
  const [pending, setPending] = useState<SheetEvent[]>([]);
  const [online, setOnline] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const pendingRef = useRef<SheetEvent[]>([]);
  const flushing = useRef(false);

  const savePending = useCallback(
    (list: SheetEvent[]) => {
      pendingRef.current = list;
      setPending(list);
      try {
        localStorage.setItem(storeKey, JSON.stringify(list));
      } catch {
        // storage full / private mode: the queue still lives in memory
      }
    },
    [storeKey],
  );

  const reload = useCallback(async () => {
    const [s, p, e] = await Promise.all([
      supabase.from("scoresheets").select("*").eq("id", sheetId).single(),
      supabase.from("sheet_players").select("*").eq("sheet_id", sheetId),
      supabase.from("sheet_events").select("*").eq("sheet_id", sheetId).order("at"),
    ]);
    if (s.error || p.error || e.error) {
      setOnline(false);
      return false;
    }
    setOnline(true);
    setData({ sheet: s.data, players: p.data, events: e.data });
    return true;
  }, [supabase, sheetId]);

  const flush = useCallback(async () => {
    if (flushing.current || !pendingRef.current.length) return;
    flushing.current = true;
    try {
      for (const ev of [...pendingRef.current]) {
        const { error: err } = await supabase.from("sheet_events").upsert(ev, { onConflict: "id", ignoreDuplicates: true });
        if (err) {
          // no signal: try again later. A refusal (rules / rights): drop it and say why.
          if (!err.code || err.message.toLowerCase().includes("fetch")) {
            setOnline(false);
            setPending([...pendingRef.current]);
            break;
          }
          setError(`Acțiunea nu a fost salvată: ${err.message}`);
        }
        savePending(pendingRef.current.filter((x) => x.id !== ev.id));
      }
      await reload();
    } finally {
      flushing.current = false;
    }
  }, [supabase, reload, savePending]);

  // restore what this device had not sent yet (page reloaded without signal)
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storeKey) ?? "[]") as SheetEvent[];
      if (saved.length) {
        pendingRef.current = saved;
        void flush();
      }
    } catch {
      // ignore broken storage
    }
  }, [storeKey, flush]);

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      if (pendingRef.current.length) void flush();
      else void reload();
    };
    const t = setInterval(tick, POLL_MS);
    const onVisible = () => tick();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
    };
  }, [flush, reload]);

  const addEvent = useCallback(
    (ev: NewEvent) => {
      const row: SheetEvent = {
        ...ev,
        minute: ev.minute ?? null,
        id: newId(),
        sheet_id: sheetId,
        period: ev.period ?? data.sheet.period,
        at: new Date().toISOString(),
      };
      savePending([...pendingRef.current, row]);
      void flush();
      return row;
    },
    [sheetId, data.sheet.period, savePending, flush],
  );

  /** Delete an action (also one still waiting to be sent). */
  const deleteEvent = useCallback(
    async (id: string) => {
      if (pendingRef.current.some((x) => x.id === id)) {
        savePending(pendingRef.current.filter((x) => x.id !== id));
        return true;
      }
      const { error: err } = await supabase.from("sheet_events").delete().eq("id", id);
      if (err) {
        setError(`Nu s-a putut șterge: ${err.message}`);
        return false;
      }
      setData((d) => ({ ...d, events: d.events.filter((x) => x.id !== id) }));
      void reload();
      return true;
    },
    [supabase, reload, savePending],
  );

  const updateEvent = useCallback(
    async (id: string, patch: Partial<SheetEvent>) => {
      if (pendingRef.current.some((x) => x.id === id)) {
        savePending(pendingRef.current.map((x) => (x.id === id ? { ...x, ...patch } : x)));
        return true;
      }
      const { error: err } = await supabase.from("sheet_events").update(patch).eq("id", id);
      if (err) {
        setError(`Nu s-a putut modifica: ${err.message}`);
        return false;
      }
      await reload();
      return true;
    },
    [supabase, reload, savePending],
  );

  const updateSheet = useCallback(
    async (patch: Partial<Sheet>) => {
      setData((d) => ({ ...d, sheet: { ...d.sheet, ...patch } }));
      const { error: err } = await supabase.from("scoresheets").update(patch).eq("id", sheetId);
      if (err) {
        setError(`Nu s-a putut salva: ${err.message}`);
        await reload();
        return false;
      }
      return true;
    },
    [supabase, sheetId, reload],
  );

  const events = useMemo(() => {
    const known = new Set(data.events.map((e) => e.id));
    return [...data.events, ...pending.filter((e) => !known.has(e.id))];
  }, [data.events, pending]);

  return {
    supabase,
    sheet: data.sheet,
    players: data.players,
    events,
    pendingCount: pending.length,
    online,
    error,
    clearError: () => setError(null),
    addEvent,
    deleteEvent,
    updateEvent,
    updateSheet,
    reload,
  };
}
