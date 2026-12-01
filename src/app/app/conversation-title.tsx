"use client";

/**
 * The conversation's name in the header. Named from the first question automatically;
 * double-click (or the pencil, or Enter on focus) to rename it. Enter or leaving the
 * field saves, Escape cancels, an empty name goes back to the automatic one. Names are
 * kept in this browser only (local-store `renameThread`), and the sidebar shows them too.
 */
import * as React from "react";
import { PenLine } from "lucide-react";
import { renameThread, useThreadTitles } from "./local-store";

/** A short name from a question: its first clause, cut on a word near 52 characters. */
export function autoTitle(question: string): string {
  const q = question.replace(/\s+/g, " ").trim().replace(/[?.!]+$/, "");
  const clause = q.split(/(?<=[?.!;])\s/)[0] ?? q;
  if (clause.length <= 52) return clause;
  const cut = clause.slice(0, 52);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 30 ? cut.lastIndexOf(" ") : 52)}…`;
}

export function ConversationTitle({ id, fallback }: { id: string | null; fallback: string }) {
  const titles = useThreadTitles();
  const name = (id && titles[id]) || fallback;
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(name);
  const input = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (editing) input.current?.select();
  }, [editing]);

  if (!id) {
    // Nothing to rename until the first question is saved.
    return <h1 className="mt-0.5 truncate text-body font-medium text-fg">{name}</h1>;
  }

  const start = () => {
    setDraft(name);
    setEditing(true);
  };
  const save = () => {
    setEditing(false);
    const next = draft.trim();
    if (next !== name) renameThread(id, next === fallback ? "" : next);
  };

  return editing ? (
    <input
      ref={input}
      aria-label="Conversation name"
      value={draft}
      maxLength={80}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          save();
        } else if (e.key === "Escape") {
          e.preventDefault();
          setEditing(false);
        }
      }}
      className="bare mt-0.5 -ml-1.5 h-7 w-full max-w-[420px] rounded-chip border border-line-control bg-ground px-1.5 text-body font-medium text-fg outline-none focus-visible:border-fg"
    />
  ) : (
    <div className="group/title mt-0.5 flex min-w-0 items-center gap-1">
      <h1
        className="-ml-1.5 cursor-text truncate rounded-chip px-1.5 text-body font-medium text-fg transition-colors duration-150 hover:bg-wash-2"
        onDoubleClick={start}
        title="Double-click to rename"
      >
        <span key={name} className="c-fade">{name}</span>
      </h1>
      <button
        type="button"
        onClick={start}
        aria-label="Rename conversation"
        className="grid size-7 flex-none place-items-center rounded-chip text-fg-3 opacity-0 transition-opacity duration-150 hover:bg-wash-2 hover:text-fg focus-visible:opacity-100 group-hover/title:opacity-100"
      >
        <PenLine className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}
