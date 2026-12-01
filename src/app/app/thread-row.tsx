"use client";

/**
 * One conversation in the sidebar, after Claude's: right-click it, or use the "…" that
 * appears on hover, for the same menu — Pin, Rename, Copy conversation ID, Archive,
 * Delete. Each has a letter while the menu is open. Rename happens in place; Delete asks
 * first. Pins, names and the archive are kept in this browser.
 */
import * as React from "react";
import Link from "next/link";
import { ContextMenu as CM, DropdownMenu as DM } from "radix-ui";
import { MoreHorizontal, Pin } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { LocalThread } from "@/lib/thread";
import { forgetThread, renameThread, toggleArchive, togglePin } from "./local-store";

type Action = "pin" | "rename" | "copy" | "archive" | "delete";

const menu =
  "c-menu z-50 min-w-[220px] overflow-hidden rounded-xl border border-line-2 bg-ground p-1.5 text-fg shadow-float outline-none";
const item =
  "flex min-h-8 cursor-default select-none items-center gap-6 rounded-lg px-2.5 text-ui text-fg outline-none transition-colors duration-100 data-[highlighted]:bg-wash-2";
const sep = "my-1 h-px bg-line";

function Items({
  Item,
  Separator,
  pinned,
  archived,
  run,
}: {
  Item: typeof CM.Item | typeof DM.Item;
  Separator: typeof CM.Separator | typeof DM.Separator;
  pinned: boolean;
  archived: boolean;
  run: (a: Action) => void;
}) {
  const row = (a: Action, label: string, key?: string) => (
    <Item className={item} onSelect={() => run(a)}>
      <span className="flex-1">{label}</span>
      {key ? <kbd className="font-sans text-caption text-fg-3">{key}</kbd> : null}
    </Item>
  );
  return (
    <>
      {archived ? null : row("pin", pinned ? "Unpin" : "Pin", "P")}
      {row("rename", "Rename", "R")}
      {row("copy", "Copy conversation ID")}
      <Separator className={sep} />
      {row("archive", archived ? "Unarchive" : "Archive", "A")}
      {row("delete", "Delete", "D")}
    </>
  );
}

export function ThreadRow({
  thread,
  title,
  current,
  pinned,
  archived = false,
}: {
  thread: LocalThread;
  title: string;
  current: boolean;
  pinned: boolean;
  archived?: boolean;
}) {
  const href = `/app?c=${encodeURIComponent(thread.id)}`;
  const [renaming, setRenaming] = React.useState(false);
  const [draft, setDraft] = React.useState(title);
  const [dotsOpen, setDotsOpen] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);
  const input = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (renaming) input.current?.select();
  }, [renaming]);

  const run = (a: Action) => {
    if (a === "pin") togglePin(thread.id);
    else if (a === "archive") toggleArchive(thread.id);
    else if (a === "copy") {
      void navigator.clipboard?.writeText(thread.id).then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1400);
      });
    } else if (a === "rename") {
      setDraft(title);
      // After the menu has closed and returned focus, or the input loses it at once.
      window.setTimeout(() => setRenaming(true), 0);
    } else if (a === "delete") window.setTimeout(() => setConfirming(true), 0);
  };

  /** Letter shortcuts while a menu is open. */
  const onMenuKey = (e: React.KeyboardEvent, close: () => void) => {
    const map: Record<string, Action> = { r: "rename", a: "archive", d: "delete", ...(archived ? {} : { p: "pin" }) };
    const a = map[e.key.toLowerCase()];
    if (!a || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    close();
    run(a);
  };

  const save = () => {
    setRenaming(false);
    if (draft.trim() !== title) renameThread(thread.id, draft);
  };

  if (renaming) {
    return (
      <input
        ref={input}
        aria-label="Conversation name"
        value={draft}
        maxLength={80}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") save();
          else if (e.key === "Escape") setRenaming(false);
        }}
        className="bare h-8 w-full rounded-lg border border-line-control bg-ground px-2.5 text-ui text-fg outline-none"
      />
    );
  }

  return (
    <>
    <Dialog open={confirming} onOpenChange={setConfirming}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle className="text-body font-medium">Delete conversation?</DialogTitle>
          <DialogDescription className="text-ui text-fg-2">
            &ldquo;{title}&rdquo; will be removed from your conversations.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <button type="button" onClick={() => setConfirming(false)} className="c-chip min-h-9 rounded-lg px-4 text-fg-2 hover:bg-wash-2 hover:text-fg">
            Cancel
          </button>
          <button
            type="button"
            autoFocus
            onClick={() => {
              setConfirming(false);
              forgetThread(thread.id);
            }}
            className="c-chip min-h-9 rounded-lg bg-fg px-4 font-medium text-ground hover:opacity-85"
          >
            Delete
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <CM.Root>
      <CM.Trigger asChild>
        <div
          className={cn(
            "group/row relative flex items-center rounded-lg transition-colors duration-150 hover:bg-wash-2",
            (current || dotsOpen) && "bg-wash-2",
            "data-[state=open]:bg-wash-2",
          )}
        >
          <Link
            href={href}
            aria-current={current ? "page" : undefined}
            onDoubleClick={(e) => {
              e.preventDefault();
              run("rename");
            }}
            className="flex min-h-11 min-w-0 flex-1 items-center gap-2 px-2.5 pr-9 text-ui text-fg-2 transition-colors duration-150 group-hover/row:text-fg aria-[current=page]:text-fg md:min-h-8"
          >
            {pinned ? <Pin className="size-3 flex-none text-fg-3" aria-hidden /> : null}
            <span className="truncate">{copied ? "Conversation ID copied" : title}</span>
          </Link>
          <DM.Root open={dotsOpen} onOpenChange={setDotsOpen}>
            <DM.Trigger asChild>
              <button
                type="button"
                aria-label={`Options for ${title}`}
                className={cn(
                  "absolute right-1 grid size-7 place-items-center rounded-md text-fg-3 opacity-0 transition-opacity duration-150 hover:bg-line hover:text-fg focus-visible:opacity-100 group-hover/row:opacity-100 max-md:opacity-100",
                  dotsOpen && "opacity-100",
                )}
              >
                <MoreHorizontal className="size-4" aria-hidden />
              </button>
            </DM.Trigger>
            <DM.Portal>
              <DM.Content
                data-slot="dropdown-menu-content"
                side="right"
                align="start"
                sideOffset={6}
                collisionPadding={12}
                className={menu}
                onKeyDown={(e) => onMenuKey(e, () => setDotsOpen(false))}
              >
                <Items Item={DM.Item} Separator={DM.Separator} pinned={pinned} archived={archived} run={run} />
              </DM.Content>
            </DM.Portal>
          </DM.Root>
        </div>
      </CM.Trigger>
      <CM.Portal>
        <CM.Content
          data-slot="context-menu-content"
          collisionPadding={12}
          className={menu}
          onKeyDown={(e) => onMenuKey(e, () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })))}
        >
          <Items Item={CM.Item} Separator={CM.Separator} pinned={pinned} archived={archived} run={run} />
        </CM.Content>
      </CM.Portal>
    </CM.Root>
    </>
  );
}
