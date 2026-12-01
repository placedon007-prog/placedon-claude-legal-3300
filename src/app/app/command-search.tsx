"use client";

/**
 * Search, after Claude's ⌘K palette: one field over this browser's conversations and the
 * console's screens, tabs to narrow it, arrow keys to move, Enter to open, Esc to close.
 * Nothing is sent anywhere — it filters what this browser already lists.
 */
import * as React from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, MessageSquare, Search, SquarePen } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { GROUPS } from "./console-nav";
import { useLocalThreads, useThreadTitles } from "./local-store";

type Tab = "all" | "conversations" | "screens";
interface Row {
  key: string;
  label: string;
  note?: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  kind: "conversation" | "screen" | "action";
}

const TABS: { id: Tab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "conversations", label: "Conversations" },
  { id: "screens", label: "Screens" },
];

export function useCommandSearch(): [boolean, (open: boolean) => void] {
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return [open, setOpen];
}

export function CommandSearch({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const threads = useLocalThreads();
  const titles = useThreadTitles();
  const [query, setQuery] = React.useState("");
  const [tab, setTab] = React.useState<Tab>("all");
  const [active, setActive] = React.useState(0);
  const list = React.useRef<HTMLUListElement>(null);

  const q = query.trim().toLowerCase();
  const rows = React.useMemo(() => {
    const conversations: Row[] = threads.map((t) => ({
      key: `c:${t.id}`,
      label: titles[t.id] || t.title,
      href: `/app?c=${encodeURIComponent(t.id)}`,
      icon: MessageSquare,
      kind: "conversation",
    }));
    const screens: Row[] = GROUPS.flatMap((g) =>
      g.links.map((l) => ({ key: `s:${l.href}`, label: l.label, note: g.title, href: l.href, icon: l.icon, kind: "screen" as const })),
    );
    const actions: Row[] = [{ key: "a:new", label: "New question", href: "/app", icon: SquarePen, kind: "action" }];
    const pool = tab === "conversations" ? conversations : tab === "screens" ? screens : [...conversations.slice(0, 8), ...screens, ...actions];
    return q ? pool.filter((r) => r.label.toLowerCase().includes(q) || r.note?.toLowerCase().includes(q)) : pool;
  }, [threads, titles, tab, q]);

  const go = (row: Row | undefined) => {
    if (!row) return;
    onOpenChange(false);
    if (row.kind === "action") window.location.assign(row.href);
    else router.push(row.href);
  };

  React.useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const sections: { title: string; rows: { row: Row; i: number }[] }[] = [];
  rows.forEach((row, i) => {
    const title = row.kind === "conversation" ? "Recent conversations" : row.kind === "screen" ? "Screens" : "Actions";
    const last = sections[sections.length - 1];
    if (last?.title === title) last.rows.push({ row, i });
    else sections.push({ title, rows: [{ row, i }] });
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) {
          setQuery("");
          setTab("all");
          setActive(0);
        }
        onOpenChange(o);
      }}
    >
      <DialogContent className="top-[18%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-[600px]" showCloseButton={false}>
        <DialogTitle className="sr-only">Search</DialogTitle>
        <div className="flex items-center gap-2.5 border-b border-line px-4">
          <Search className="size-4 flex-none text-fg-3" aria-hidden />
          <input
            autoFocus
            aria-label="Search conversations and screens"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(rows.length - 1, a + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(0, a - 1));
              } else if (e.key === "Enter") {
                e.preventDefault();
                go(rows[active]);
              } else if (e.key === "Tab") {
                e.preventDefault();
                const i = TABS.findIndex((t) => t.id === tab);
                setTab(TABS[(i + (e.shiftKey ? TABS.length - 1 : 1)) % TABS.length].id);
                setActive(0);
              }
            }}
            placeholder="Search"
            className="bare h-12 w-full bg-transparent text-body text-fg outline-none placeholder:text-fg-3"
          />
        </div>
        <div role="tablist" aria-label="Narrow the search" className="flex gap-1 border-b border-line px-3 py-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => {
                setTab(t.id);
                setActive(0);
              }}
              className="c-chip min-h-7 rounded-chip px-2.5 text-fg-2 transition-colors duration-150 hover:bg-wash-2 hover:text-fg aria-selected:bg-wash-2 aria-selected:text-fg"
            >
              {t.label}
            </button>
          ))}
        </div>
        <ul ref={list} role="listbox" aria-label="Results" className="max-h-[340px] overflow-y-auto p-2">
          {rows.length === 0 ? (
            <li className="px-3 py-6 text-center text-ui text-fg-3">
              {tab === "conversations" && !q ? "Questions you ask in this browser appear here." : "Nothing here matches."}
            </li>
          ) : (
            sections.map((s) => (
              <li key={s.title} role="presentation">
                <p className="px-3 pt-2 pb-1 text-caption text-fg-3">{s.title}</p>
                <ul role="presentation">
                  {s.rows.map(({ row, i }) => (
                    <li
                      key={row.key}
                      role="option"
                      aria-selected={i === active}
                      data-i={i}
                      onMouseMove={() => setActive(i)}
                      onClick={() => go(row)}
                      className={cn(
                        "flex min-h-9 cursor-pointer items-center gap-2.5 rounded-lg px-3 text-ui text-fg-2",
                        i === active && "bg-wash-2 text-fg",
                      )}
                    >
                      <row.icon className="size-4 flex-none" />
                      <span className="truncate">{row.label}</span>
                      {row.note ? <span className="flex-none text-caption text-fg-3">· {row.note}</span> : null}
                      {i === active ? <CornerDownLeft className="ml-auto size-3.5 flex-none text-fg-3" aria-hidden /> : null}
                    </li>
                  ))}
                </ul>
              </li>
            ))
          )}
        </ul>
        <div className="flex items-center gap-4 border-t border-line px-4 py-2 text-caption text-fg-3">
          <span>
            <Kbd>Esc</Kbd> Close
          </span>
          <span>
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> Move
          </span>
          <span>
            <Kbd>Tab</Kbd> Change type
          </span>
          <span className="ml-auto">
            <Kbd>↵</Kbd> Open
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="mr-1 inline-grid min-w-5 place-items-center rounded-[4px] border border-line-2 px-1 font-sans text-caption text-fg-2">{children}</kbd>;
}
