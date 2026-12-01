"use client";

/**
 * What this BROWSER remembers: the threads it started and whether the sidebar is expanded.
 *
 * With the shared passcode the sidebar lists only these, and says so. Signed-in accounts
 * also see their saved conversations, listed by the server one matter at a time. Storage can be missing or throw (private windows, blocked site
 * data); every read falls back to the empty state rather than breaking the screen.
 */
import * as React from "react";
import type { LocalThread } from "@/lib/thread";
import type { QueuedMemory } from "@/lib/conversation";
import type { ThreadDocument } from "@/lib/thread-documents";
import { activityAt, cleanName, MAX_ACTIVITY, type Activity } from "@/lib/greeting";
import { readStoredFacts, type StoredFact } from "@/lib/company-facts";
import { THEME_KEY } from "@/lib/console-theme";

const THREADS_KEY = "placedon.console.threads.v1";
const SIDEBAR_KEY = "placedon.console.sidebar.v1";
const CHANGED = "placedon:local-store";
const MAX_THREADS = 50;

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage refused. The screen still works; it just will not remember.
  }
  window.dispatchEvent(new Event(CHANGED));
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

/* useSyncExternalStore needs a stable snapshot, so the raw string is the snapshot and the
   parse happens in a memo. */
function useStored(key: string): string | null {
  return React.useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );
}

export function useLocalThreads(): LocalThread[] {
  const raw = useStored(THREADS_KEY);
  return React.useMemo(() => {
    try {
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? (parsed as LocalThread[]) : [];
    } catch {
      return [];
    }
  }, [raw]);
}

/** Record a turn: the thread moves to the top, keeping its first title. */
export function rememberThread(id: string, title: string): void {
  let list: LocalThread[] = [];
  try {
    const parsed: unknown = JSON.parse(read(THREADS_KEY) ?? "[]");
    if (Array.isArray(parsed)) list = parsed as LocalThread[];
  } catch {
    list = [];
  }
  const existing = list.find((t) => t?.id === id);
  const next: LocalThread = { id, title: existing?.title ?? title.slice(0, 80), at: new Date().toISOString() };
  write(THREADS_KEY, JSON.stringify([next, ...list.filter((t) => t?.id !== id)].slice(0, MAX_THREADS)));
}

/** Collapsed (icon rail) is the default; expanded is remembered per browser. */
export function useSidebarExpanded(): [boolean, (v: boolean) => void] {
  const raw = useStored(SIDEBAR_KEY);
  const set = React.useCallback((v: boolean) => write(SIDEBAR_KEY, v ? "expanded" : "collapsed"), []);
  return [raw !== "collapsed", set];
}

/* ── the welcome line: name, switch, and when questions are asked ─────────── */

const NAME_KEY = "placedon.console.name.v1";
const GREETING_KEY = "placedon.console.greeting.v1";
const ACTIVITY_KEY = "placedon.console.activity.v1";

/** What the user asked to be called. Kept in this browser only. */
export function useDisplayName(): [string | null, (name: string | null) => void] {
  const raw = useStored(NAME_KEY);
  const set = React.useCallback((name: string | null) => {
    if (name === null) {
      try {
        window.localStorage.removeItem(NAME_KEY);
      } catch {
        // nothing to remove
      }
      window.dispatchEvent(new Event(CHANGED));
    } else write(NAME_KEY, name);
  }, []);
  return [cleanName(raw), set];
}

/** Nicknames from usage are on unless switched off. */
export function useNicknamesOn(): [boolean, (on: boolean) => void] {
  const raw = useStored(GREETING_KEY);
  const set = React.useCallback((on: boolean) => write(GREETING_KEY, on ? "on" : "off"), []);
  return [raw !== "off", set];
}

export function useActivity(): Activity[] {
  const raw = useStored(ACTIVITY_KEY);
  return React.useMemo(() => {
    try {
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? (parsed as Activity[]) : [];
    } catch {
      return [];
    }
  }, [raw]);
}

/** Record that a question was asked now: day, hour and weekday only. */
export function recordActivity(now: Date): void {
  let list: Activity[] = [];
  try {
    const parsed: unknown = JSON.parse(read(ACTIVITY_KEY) ?? "[]");
    if (Array.isArray(parsed)) list = parsed as Activity[];
  } catch {
    list = [];
  }
  write(ACTIVITY_KEY, JSON.stringify([...list, activityAt(now)].slice(-MAX_ACTIVITY)));
}

/** Forget the usage pattern (the menu's "Forget my pattern"). */
export function forgetActivity(): void {
  try {
    window.localStorage.removeItem(ACTIVITY_KEY);
  } catch {
    // nothing to forget
  }
  window.dispatchEvent(new Event(CHANGED));
}

/* ── which sources each thread searches ───────────────────────────────────── */

const SOURCES_KEY = "placedon.console.sources.v1";
/** The choice made before a thread exists; copied to the thread when it gets an id. */
export const NEW_THREAD = "new";

/** The raw stored choice for a thread (validated by `chosenOrDefault` against sources.list). */
export function useThreadSources(thread: string): [unknown, (ids: readonly string[]) => void] {
  const raw = useStored(SOURCES_KEY);
  const stored = React.useMemo(() => {
    try {
      const map: unknown = raw ? JSON.parse(raw) : {};
      return map && typeof map === "object" ? (map as Record<string, unknown>)[thread] : undefined;
    } catch {
      return undefined;
    }
  }, [raw, thread]);
  const set = React.useCallback((ids: readonly string[]) => rememberThreadSources(thread, ids), [thread]);
  return [stored, set];
}

export function rememberThreadSources(thread: string, ids: readonly string[]): void {
  let map: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(read(SOURCES_KEY) ?? "{}");
    if (parsed && typeof parsed === "object") map = parsed as Record<string, unknown>;
  } catch {
    map = {};
  }
  write(SOURCES_KEY, JSON.stringify({ ...map, [thread]: [...ids] }));
}

/* ── the composer draft held across a sign-in round-trip ──────────────────── */

/**
 * When a send is refused because the session ended, the question the user typed must not be
 * lost while they re-authenticate. It is parked in sessionStorage (this tab only, cleared
 * when the tab closes) keyed by the path we return to, and restored once — so re-auth lands
 * back on the same thread with the draft intact, and a stale draft never leaks to a
 * different thread or another tab.
 */
const RESUME_KEY = "placedon.console.resume.v1";

export function stashResume(path: string, text: string): void {
  try {
    window.sessionStorage.setItem(RESUME_KEY, JSON.stringify({ path, text }));
  } catch {
    // Storage refused: recovery still routes to sign-in, only the draft is not kept.
  }
}

/** Read and remove the parked draft, but only when it belongs to the path we are on now. */
export function takeResume(path: string): string | null {
  let raw: string | null = null;
  try {
    raw = window.sessionStorage.getItem(RESUME_KEY);
    if (raw !== null) window.sessionStorage.removeItem(RESUME_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const { path: from, text } = parsed as Record<string, unknown>;
    return from === path && typeof text === "string" && text ? text : null;
  } catch {
    return null;
  }
}

// Queued-turn details survive a workspace remount within this page load only; a reload
// starts without them, and the queued card then shows no timer rather than a guessed one.
const MAX_QUEUED_MEMORY = 20;
let queuedMemory: readonly QueuedMemory[] = [];

export function rememberQueued(entry: QueuedMemory): void {
  queuedMemory = [entry, ...queuedMemory.filter((m) => m.key !== entry.key)].slice(0, MAX_QUEUED_MEMORY);
}

export function rememberedQueued(): readonly QueuedMemory[] {
  return queuedMemory;
}

// The documents a thread's last question used, so a remount (new thread → its id) keeps the
// composer's carried chips. This page load only; a reopened thread reads them from its answers.
const carriedDocuments = new Map<string, readonly ThreadDocument[]>();

export function rememberCarried(conversationId: string, documents: readonly ThreadDocument[]): void {
  carriedDocuments.set(conversationId, documents);
}

export function rememberedCarried(conversationId: string | null): readonly ThreadDocument[] | undefined {
  return conversationId ? carriedDocuments.get(conversationId) : undefined;
}

// Company facts, against a backend without the company profile (032): this
// browser keeps the confirmed ones and the Company page says so.
const COMPANY_KEY = "placedon.console.company.v1";

export function useCompanyFacts(): readonly StoredFact[] {
  const raw = useStored(COMPANY_KEY);
  return React.useMemo(() => readStoredFacts(raw), [raw]);
}

export function saveCompanyFacts(facts: readonly StoredFact[]): void {
  write(COMPANY_KEY, JSON.stringify(facts));
}

/* ── review tables this browser opened, and the names of the files it ticked ── */

const TABLES_KEY = "placedon.console.tables.v1";
const DOC_NAMES_KEY = "placedon.console.docnames.v1";
const MAX_TABLES = 50;
const MAX_DOC_NAMES = 500;
export type LocalTable = { id: string; name: string; at: string };

function readJson<T>(key: string, fallback: T, ok: (v: unknown) => boolean): T {
  try {
    const parsed: unknown = JSON.parse(read(key) ?? "null");
    return ok(parsed) ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
}
const isRecord = (v: unknown) => Boolean(v) && typeof v === "object" && !Array.isArray(v);

/** Only used when the firm-wide list is unavailable; the page says so. */
export function useLocalTables(): LocalTable[] {
  const raw = useStored(TABLES_KEY);
  return React.useMemo(() => {
    try {
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? (parsed as LocalTable[]).filter((t) => typeof t?.id === "string") : [];
    } catch {
      return [];
    }
  }, [raw]);
}

export function rememberTable(id: string, name: string): void {
  const list = readJson<LocalTable[]>(TABLES_KEY, [], Array.isArray);
  const existing = list.find((t) => t?.id === id);
  const next: LocalTable = { id, name: (name || existing?.name || "Untitled table").slice(0, 120), at: existing?.at ?? new Date().toISOString() };
  write(TABLES_KEY, JSON.stringify([next, ...list.filter((t) => t?.id !== id)].slice(0, MAX_TABLES)));
}

/** A table addresses documents by content; the file names come from what was ticked here. */
export function rememberDocNames(names: Readonly<Record<string, string>>): void {
  const map = readJson<Record<string, string>>(DOC_NAMES_KEY, {}, isRecord);
  const merged = Object.entries({ ...map, ...names }).slice(-MAX_DOC_NAMES);
  write(DOC_NAMES_KEY, JSON.stringify(Object.fromEntries(merged)));
}

export function useDocNames(): Readonly<Record<string, string>> {
  const raw = useStored(DOC_NAMES_KEY);
  return React.useMemo(() => {
    try {
      const parsed: unknown = raw ? JSON.parse(raw) : {};
      return isRecord(parsed) ? (parsed as Record<string, string>) : {};
    } catch {
      return {};
    }
  }, [raw]);
}

/* ── conversation names: renamed by the user, kept in this browser ───────────── */

const TITLES_KEY = "placedon.console.titles.v1";

function readTitles(raw: string | null): Record<string, string> {
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

/** Names the user gave conversations (double-click the title to rename). */
export function useThreadTitles(): Readonly<Record<string, string>> {
  const raw = useStored(TITLES_KEY);
  return React.useMemo(() => readTitles(raw), [raw]);
}

/** Rename a conversation; an empty name goes back to the automatic one. */
export function renameThread(id: string, title: string): void {
  const all = readTitles(read(TITLES_KEY));
  const clean = title.replace(/\s+/g, " ").trim().slice(0, 80);
  if (clean) all[id] = clean;
  else delete all[id];
  write(TITLES_KEY, JSON.stringify(all));
}

/* ── theme: light (default) or dark, per browser ─────────────────────────────── */

export type ConsoleTheme = "light" | "dark";

export function useConsoleTheme(): [ConsoleTheme, (t: ConsoleTheme) => void] {
  const raw = useStored(THEME_KEY);
  const set = React.useCallback((t: ConsoleTheme) => write(THEME_KEY, t), []);
  return [raw === "dark" ? "dark" : "light", set];
}

/* ── sidebar: pinned conversations and folded sections ───────────────────────── */

const PINNED_KEY = "placedon.console.pinned.v1";
const FOLDED_KEY = "placedon.console.folded.v1";

function readList(raw: string | null): string[] {
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Conversations pinned to the top of the sidebar, newest pin first. */
export function usePinned(): readonly string[] {
  const raw = useStored(PINNED_KEY);
  return React.useMemo(() => readList(raw), [raw]);
}

export function togglePin(id: string): void {
  const list = readList(read(PINNED_KEY));
  write(PINNED_KEY, JSON.stringify(list.includes(id) ? list.filter((x) => x !== id) : [id, ...list].slice(0, 20)));
}

/** Remove a conversation from THIS browser's list (its pin and its name too). The server's copy is untouched. */
export function forgetThread(id: string): void {
  let list: LocalThread[] = [];
  try {
    const parsed: unknown = JSON.parse(read(THREADS_KEY) ?? "[]");
    if (Array.isArray(parsed)) list = parsed as LocalThread[];
  } catch {
    list = [];
  }
  write(THREADS_KEY, JSON.stringify(list.filter((t) => t?.id !== id)));
  write(PINNED_KEY, JSON.stringify(readList(read(PINNED_KEY)).filter((x) => x !== id)));
  write(ARCHIVED_KEY, JSON.stringify(readList(read(ARCHIVED_KEY)).filter((x) => x !== id)));
  renameThread(id, "");
}

/** Sidebar sections the user folded away (by title). */
export function useFolded(): [readonly string[], (title: string) => void] {
  const raw = useStored(FOLDED_KEY);
  const folded = React.useMemo(() => readList(raw), [raw]);
  const toggle = React.useCallback((title: string) => {
    const list = readList(read(FOLDED_KEY));
    write(FOLDED_KEY, JSON.stringify(list.includes(title) ? list.filter((x) => x !== title) : [...list, title]));
  }, []);
  return [folded, toggle];
}

const ARCHIVED_KEY = "placedon.console.archived.v1";

/** Conversations archived out of Recent conversations (still reachable under Archived). */
export function useArchived(): readonly string[] {
  const raw = useStored(ARCHIVED_KEY);
  return React.useMemo(() => readList(raw), [raw]);
}

export function toggleArchive(id: string): void {
  const list = readList(read(ARCHIVED_KEY));
  write(ARCHIVED_KEY, JSON.stringify(list.includes(id) ? list.filter((x) => x !== id) : [id, ...list]));
  if (!list.includes(id)) write(PINNED_KEY, JSON.stringify(readList(read(PINNED_KEY)).filter((x) => x !== id)));
}
