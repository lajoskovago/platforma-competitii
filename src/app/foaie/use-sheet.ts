"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { browserSupabase } from "@/lib/supabase/browser";
import { newId, type Sheet, type SheetEvent, type SheetPlayer } from "@/lib/scoresheet";

export type SheetData = { sheet: Sheet; players: SheetPlayer[]; events: SheetEvent[] };
export type NewEvent = Omit<SheetEvent, "id" | "sheet_id" | "at" | "period" | "minute"> & { period?: number; minute?: number | null };

/**
 * A change recorded on this device and not yet confirmed by the server. Kept in the
 * browser's storage (survives a reload or a closed tab) and sent in order as soon as
 * there is signal. Every change is safe to send twice: new actions carry an id made
 * on the device, the others set a value.
 */
type Op = { key: string; at: string } & (
  | { kind: "add"; row: SheetEvent }
  | { kind: "delete"; id: string }
  | { kind: "edit"; id: string; patch: Partial<SheetEvent> }
  | { kind: "sheet"; patch: Partial<Sheet> }
  | { kind: "player"; id: string; patch: Partial<SheetPlayer> }
);
type OpInput = Op extends infer T ? (T extends Op ? Omit<T, "key" | "at"> : never) : never;

const POLL_MS = 3000;

/** No connection (as opposed to a refusal by the server's rules). */
function isNetworkError(err: { code?: string; message: string }) {
  const m = err.message.toLowerCase();
  return !err.code || m.includes("fetch") || m.includes("network") || m.includes("load failed");
}

/** The server's sheet with this device's unsent changes on top. */
function overlay(data: SheetData, ops: Op[]): SheetData {
  if (!ops.length) return data;
  let sheet = data.sheet;
  let events = data.events;
  const players = new Map(data.players.map((p) => [p.id, p]));
  for (const op of ops) {
    if (op.kind === "add") {
      if (!events.some((e) => e.id === op.row.id)) events = [...events, op.row];
    } else if (op.kind === "delete") {
      events = events.filter((e) => e.id !== op.id);
    } else if (op.kind === "edit") {
      events = events.map((e) => (e.id === op.id ? { ...e, ...op.patch } : e));
    } else if (op.kind === "sheet") {
      sheet = { ...sheet, ...op.patch };
    } else {
      const p = players.get(op.id);
      if (p) players.set(op.id, { ...p, ...op.patch });
    }
  }
  return { sheet, events, players: data.players.map((p) => players.get(p.id) ?? p) };
}

/**
 * The sheet as the server holds it, refreshed every few seconds (another official
 * may be keeping it on another phone), plus the changes this device made that the
 * server has not confirmed yet.
 */
export function useSheet(initial: SheetData) {
  const sheetId = initial.sheet.id;
  const storeKey = `foaie:${sheetId}:outbox`;
  const supabase = useMemo(() => browserSupabase(), []);
  const [server, setServer] = useState(initial);
  const [ops, setOps] = useState<Op[]>([]);
  const [online, setOnline] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const opsRef = useRef<Op[]>([]);
  const flushing = useRef(false);

  const saveOps = useCallback(
    (list: Op[]) => {
      opsRef.current = list;
      setOps(list);
      try {
        if (list.length) localStorage.setItem(storeKey, JSON.stringify(list));
        else localStorage.removeItem(storeKey);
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
    setServer({ sheet: s.data, players: p.data, events: e.data });
    return true;
  }, [supabase, sheetId]);

  const send = useCallback(
    async (op: Op) => {
      switch (op.kind) {
        case "add":
          return supabase.from("sheet_events").upsert(op.row, { onConflict: "id", ignoreDuplicates: true });
        case "delete":
          return supabase.from("sheet_events").delete().eq("id", op.id);
        case "edit":
          return supabase.from("sheet_events").update(op.patch).eq("id", op.id);
        case "sheet":
          return supabase.from("scoresheets").update(op.patch).eq("id", sheetId);
        case "player":
          return supabase.from("sheet_players").update(op.patch).eq("id", op.id);
      }
    },
    [supabase, sheetId],
  );

  const flush = useCallback(async () => {
    if (flushing.current || !opsRef.current.length) return;
    flushing.current = true;
    try {
      while (opsRef.current.length) {
        const op = opsRef.current[0];
        const { error: err } = await send(op);
        if (err && isNetworkError(err)) {
          setOnline(false); // keep it, try again later
          return;
        }
        // a refusal (rules / rights): drop it and say why
        if (err) setError(`O modificare nu a fost salvată: ${err.message}`);
        setOnline(true);
        saveOps(opsRef.current.filter((x) => x.key !== op.key));
      }
      await reload();
    } finally {
      flushing.current = false;
    }
  }, [send, reload, saveOps]);

  const queue = useCallback(
    (op: OpInput) => {
      saveOps([...opsRef.current, { ...op, key: newId(), at: new Date().toISOString() } as Op]);
      void flush();
    },
    [saveOps, flush],
  );

  // restore what this device had not sent yet (page reloaded or closed without signal)
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storeKey) ?? "[]") as Op[];
      // queue of the previous version: new actions only
      const oldKey = `foaie:${sheetId}:pending`;
      const old = JSON.parse(localStorage.getItem(oldKey) ?? "[]") as SheetEvent[];
      const restored = [...old.map((row): Op => ({ kind: "add", row, key: newId(), at: row.at })), ...saved];
      if (old.length) localStorage.removeItem(oldKey);
      if (restored.length) {
        opsRef.current = restored;
        // after this render: show the restored changes and send them
        queueMicrotask(() => {
          saveOps(restored);
          void flush();
        });
      }
    } catch {
      // ignore broken storage
    }
  }, [storeKey, sheetId, saveOps, flush]);

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      if (opsRef.current.length) void flush();
      else void reload();
    };
    const t = setInterval(tick, POLL_MS);
    const onOffline = () => setOnline(false);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("online", tick);
    window.addEventListener("offline", onOffline);
    if (!navigator.onLine) queueMicrotask(onOffline);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("online", tick);
      window.removeEventListener("offline", onOffline);
    };
  }, [flush, reload]);

  // closing or reloading the page with unsent changes: ask first
  useEffect(() => {
    if (!ops.length) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [ops.length]);

  const data = useMemo(() => overlay(server, ops), [server, ops]);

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
      queue({ kind: "add", row });
      return row;
    },
    [sheetId, data.sheet.period, queue],
  );

  /** Delete an action. One not sent yet is simply dropped from the queue. */
  const deleteEvent = useCallback(
    async (id: string) => {
      if (opsRef.current.some((x) => x.kind === "add" && x.row.id === id)) {
        saveOps(opsRef.current.filter((x) => !((x.kind === "add" && x.row.id === id) || (x.kind === "edit" && x.id === id))));
        return true;
      }
      queue({ kind: "delete", id });
      return true;
    },
    [saveOps, queue],
  );

  const updateEvent = useCallback(
    async (id: string, patch: Partial<SheetEvent>) => {
      const pendingAdd = opsRef.current.find((x) => x.kind === "add" && x.row.id === id);
      if (pendingAdd) {
        saveOps(opsRef.current.map((x) => (x.kind === "add" && x.row.id === id ? { ...x, row: { ...x.row, ...patch } } : x)));
        void flush();
        return true;
      }
      queue({ kind: "edit", id, patch });
      return true;
    },
    [saveOps, flush, queue],
  );

  const updateSheet = useCallback(
    async (patch: Partial<Sheet>) => {
      queue({ kind: "sheet", patch });
      return true;
    },
    [queue],
  );

  /** Change a player on the sheet during the game (e.g. "entered the game"). */
  const updatePlayer = useCallback(
    async (id: string, patch: Partial<SheetPlayer>) => {
      queue({ kind: "player", id, patch });
      return true;
    },
    [queue],
  );

  return {
    supabase,
    sheet: data.sheet,
    players: data.players,
    events: data.events,
    pendingCount: ops.length,
    /** when the oldest unsent change was made */
    pendingSince: ops[0]?.at ?? null,
    online,
    error,
    clearError: () => setError(null),
    addEvent,
    deleteEvent,
    updateEvent,
    updateSheet,
    updatePlayer,
    reload,
  };
}
