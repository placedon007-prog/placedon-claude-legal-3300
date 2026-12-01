"use client";

import * as React from "react";
import { History } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import Link from "next/link";
import { loadMatterHistory, type MatterHistory } from "./actions";
import { useArchived, useLocalThreads, useThreadTitles } from "./local-store";

/** Unfiled: this browser's own recent conversations, and how to give one a shared history. */
function UnfiledHistory() {
  const threads = useLocalThreads();
  const titles = useThreadTitles();
  const archived = useArchived();
  const list = threads.filter((t) => !archived.includes(t.id)).slice(0, 8);
  return <>
    {list.length ? <ul className="pb-1">{list.map((t) => <li key={t.id}><Link href={`/app?c=${encodeURIComponent(t.id)}`} className="flex min-h-9 items-center truncate rounded-chip px-2 text-ui text-fg-2 transition-colors duration-150 hover:bg-wash-2 hover:text-fg"><span className="truncate">{titles[t.id] || t.title}</span></Link></li>)}</ul>
      : <p className="px-2 pb-2 text-ui text-fg-3">No conversations yet.</p>}
    <p className="border-t border-line px-2 pt-2 text-caption text-fg-3">Unfiled conversations are kept in this browser. To share a conversation&rsquo;s history with your team, choose a matter in the composer before you send.</p>
  </>;
}

/** Lists only the selected matter; there is deliberately no cross-matter history request. */
export function MatterHistoryMenu({ matterId, initialHistory }: { matterId: string | null; initialHistory: MatterHistory | null }) {
  const [history, setHistory] = React.useState(initialHistory);
  const [pending, startTransition] = React.useTransition();
  const [open, setOpen] = React.useState(false);
  return <Popover open={open} onOpenChange={(next) => {
    setOpen(next);
    if (!next || !matterId) return;
    startTransition(async () => {
      try { setHistory(await loadMatterHistory(matterId)); }
      catch { setHistory({ phase: "unavailable", message: "Matter history did not arrive. Close and reopen to retry." }); }
    });
  }}>
    <PopoverTrigger asChild><button type="button" className="c-chip flex min-h-8 items-center gap-1.5 rounded-chip px-2.5 text-ui text-fg-2 transition-colors duration-150 hover:bg-wash-2 hover:text-fg aria-expanded:bg-wash-2 aria-expanded:text-fg max-sm:min-h-11"><History className="size-4" aria-hidden />History</button></PopoverTrigger>
    <PopoverContent align="end" className="max-h-[60dvh] w-[min(360px,calc(100vw-24px))] overflow-y-auto p-2">
      <p className="px-2 py-2 text-ui font-medium text-fg">{matterId ? "Conversations in this matter" : "Recent unfiled conversations"}</p>
      {!matterId ? <UnfiledHistory />
        : pending && !history ? <p role="status" className="px-2 py-3 text-ui text-fg-3">Loading saved conversations…</p>
        : history?.phase === "unavailable" ? <p role="status" className="px-2 py-3 text-ui text-fg-2">{history.message}</p>
        : history?.phase === "loaded" && history.conversations.length ? <ul>{history.conversations.map((conversation) => <li key={conversation.conversation_id}><a href={`/app?c=${encodeURIComponent(conversation.conversation_id)}`} className="block min-h-11 rounded-chip px-2 py-3 text-body text-fg hover:bg-wash-2">{conversation.title || "Untitled conversation"}</a></li>)}</ul>
        : <p className="px-2 py-3 text-ui text-fg-3">No saved conversations in this matter.</p>}
      {matterId ? <p className="border-t border-line px-2 pt-2 text-caption text-fg-3">Loaded from this workspace’s server.</p> : null}
    </PopoverContent>
  </Popover>;
}
