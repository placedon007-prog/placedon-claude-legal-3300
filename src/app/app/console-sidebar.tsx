"use client";

/**
 * The console's navigation.
 *
 * Desktop: an icon rail by default, every icon with a tooltip; the toggle expands it to
 * labelled links with the conversation list, and the choice is remembered per browser.
 * Below 768px: a top bar whose menu button opens the same content in a left sheet.
 */
import * as React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PenLine,
  Plus,
  Search,
  Settings,
  ChevronDown,
  ChevronRight,
  Wrench,
  SquarePen,
  UserRound,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { PlacedonMark } from "@/components/brand/placedon-mark";
import { unlistedLocalThreads, type LocalThread } from "@/lib/thread";
import type { accountIdentity } from "@/lib/team";
import {
  useDisplayName,
  useLocalThreads,
  useFolded,
  useArchived,
  usePinned,
  useSidebarExpanded,
  useThreadTitles,
} from "./local-store";
import { ThreadRow } from "./thread-row";
import { announceNewChat } from "./new-chat";
import { ThemeToggle } from "./theme";
import { GROUPS, MORE, PRIMARY } from "./console-nav";
import { NameDialog } from "./welcome";
import { SettingsDialog } from "./settings-dialog";
import { CommandSearch, useCommandSearch } from "./command-search";

/** Opens the ⌘K search palette from anywhere in the sidebar. */
const SearchCtx = React.createContext<() => void>(() => {});
import { loadSavedConversations, logoutAction, type SavedConversations } from "./actions";

type Identity = ReturnType<typeof accountIdentity>;
/** Who is signed in and how; passed down unchanged to the menu and the thread list. */
interface Who {
  passcode: boolean;
  account: boolean;
  /** The server's account row; null for the shared passcode, or when it could not be read. */
  identity: Identity | null;
  /** List saved conversations from the server (accounts, demo) rather than this browser only. */
  serverThreads: boolean;
  /** Which UserMenu owns the ⇧⌘, shortcut: the rail's (compact) when collapsed. */
  expandedMenu: boolean;
}



/** Top-level rows (Search, the main screens, Tools): 40px, 14px text, like Claude's. */
const top =
  "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-body text-fg-2 transition-colors duration-150 hover:bg-wash-2 hover:text-fg aria-[current=page]:bg-wash-2 aria-[current=page]:font-medium aria-[current=page]:text-fg md:min-h-10";
/** The compact Tools rows: 28px on desktop, 44px on touch. */
const tool =
  "flex min-h-11 items-center gap-2.5 rounded-md px-2.5 text-ui text-fg-2 transition-colors duration-150 hover:bg-wash-2 hover:text-fg aria-[current=page]:bg-wash-2 aria-[current=page]:font-medium aria-[current=page]:text-fg md:min-h-7";
const iconOnly =
  "grid size-11 place-items-center rounded-lg md:size-9 text-fg-2 transition-colors duration-150 hover:bg-wash-2 hover:text-fg aria-[current=page]:bg-wash-2 aria-[current=page]:text-fg";

function Tip({ label, children }: { label: string; children: React.ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

function useCurrent() {
  const path = usePathname();
  return (href: string) => (href === "/app" ? path === "/app" : path.startsWith(href));
}

export function ConsoleSidebar({ passcode, account = false, identity = null, serverThreads = false }: {
  passcode: boolean; account?: boolean; identity?: Identity | null; serverThreads?: boolean;
}) {
  const [expanded, setExpanded] = useSidebarExpanded();
  const who: Who = { passcode, account, identity, serverThreads, expandedMenu: !expanded };
  const [searchOpen, setSearchOpen] = useCommandSearch();
  // Dialogs (search, settings, confirmations) centre on the content area, not the window:
  // they read the sidebar's width from this variable (app.css).
  React.useEffect(() => {
    document.documentElement.style.setProperty("--c-sidebar-w", expanded ? "264px" : "56px");
    return () => { document.documentElement.style.removeProperty("--c-sidebar-w"); };
  }, [expanded]);
  const [sheetOpen, setSheetOpen] = React.useState(false);

  return (
    <SearchCtx.Provider value={() => setSearchOpen(true)}>
      <CommandSearch open={searchOpen} onOpenChange={setSearchOpen} />
      {/* phone and small tablet */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-1 border-b border-line bg-ground px-2 md:hidden">
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetTrigger asChild>
            <button type="button" className={iconOnly} aria-label="Open navigation">
              <Menu className="size-5" aria-hidden />
            </button>
          </SheetTrigger>
          <SheetContent
            side="left"
            className="w-[288px] gap-0 bg-wash p-3 pt-14"
            // Following any link inside closes the sheet.
            onClickCapture={(e) => {
              if ((e.target as HTMLElement).closest("a")) setSheetOpen(false);
            }}
          >
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <Expanded who={who} />
          </SheetContent>
        </Sheet>
        <Brand />
        <Link href="/app" onClick={announceNewChat} aria-label="New question" className={cn(iconOnly, "ml-auto")}>
          <SquarePen className="size-5" aria-hidden />
        </Link>
      </header>

      {/* desktop: the outer column carries the wash and rule down the whole page; the
          inner aside sticks to the viewport. */}
      <div className="hidden flex-none border-r border-line bg-wash md:block">
        <aside
          aria-label="Console"
          className={cn(
            "sticky top-0 flex h-dvh flex-col",
            expanded ? "w-[264px] p-3" : "w-14 items-center px-1.5 py-3",
          )}
        >
          <div className={cn("flex items-center", expanded ? "justify-between pl-1" : "flex-col gap-1")}>
            {expanded ? <Brand /> : <BrandMark />}
            <Tip label={expanded ? "Collapse sidebar" : "Expand sidebar"}>
              <button
                type="button"
                className={iconOnly}
                aria-expanded={expanded}
                aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
                onClick={() => setExpanded(!expanded)}
              >
                {expanded ? (
                  <PanelLeftClose className="size-[18px]" aria-hidden />
                ) : (
                  <PanelLeftOpen className="size-[18px]" aria-hidden />
                )}
              </button>
            </Tip>
          </div>
          {expanded ? <Expanded who={who} /> : <Rail who={who} />}
        </aside>
      </div>
    </SearchCtx.Provider>
  );
}

function BrandMark() {
  return (
    <Link href="/app" onClick={announceNewChat} aria-label="Placedon — new question" className="rounded-lg transition-opacity duration-150 hover:opacity-80">
      <PlacedonMark className="size-7 flex-none text-fg" />
    </Link>
  );
}

/** The logo and name take you to a new question, as in Claude. */
function Brand() {
  return (
    <Link href="/app" onClick={announceNewChat} aria-label="Placedon — new question" className="flex items-center gap-2 rounded-lg text-body font-semibold tracking-[-0.01em] text-fg transition-opacity duration-150 hover:opacity-80">
      <PlacedonMark className="size-7 flex-none text-fg" />
      Placedon
    </Link>
  );
}

function Rail({ who }: { who: Who }) {
  const current = useCurrent();
  const openSearch = React.useContext(SearchCtx);
  return (
    <nav aria-label="Console" className="mt-2 flex flex-1 flex-col items-center gap-0.5">
      <Tip label="New question">
        <Link href="/app" onClick={announceNewChat} className={iconOnly} aria-label="New question">
          <SquarePen className="size-[18px]" aria-hidden />
        </Link>
      </Tip>
      <Tip label="Search  ⌘K">
        <button type="button" className={iconOnly} aria-label="Search" onClick={openSearch}>
          <Search className="size-[18px]" aria-hidden />
        </button>
      </Tip>
      <span aria-hidden className="my-2 h-px w-6 bg-line" />
      {GROUPS.map((g, gi) => (
        <React.Fragment key={g.title}>
          {gi > 0 ? <span aria-hidden className="my-1.5 h-px w-4 bg-line" /> : null}
          {g.links.map(({ href, label, icon: Icon }) => (
            <Tip key={href} label={label}>
              <Link href={href} className={iconOnly} aria-label={label} aria-current={current(href) ? "page" : undefined}>
                <Icon className="size-[18px]" aria-hidden />
              </Link>
            </Tip>
          ))}
        </React.Fragment>
      ))}
      <div className="mt-auto flex flex-col items-center gap-0.5">
        <Tip label="Light or dark">
          <ThemeToggle className={iconOnly} />
        </Tip>
        <UserMenu who={who} compact />
      </div>
    </nav>
  );
}

function Expanded({ who }: { who: Who }) {
  const current = useCurrent();
  const openSearch = React.useContext(SearchCtx);
  const [folded, toggleFold] = useFolded();
  // Folded by default; the stored entry means the user opened it.
  const toolsOpen = folded.includes("Tools:open");
  return (
    <div className="mt-3 flex min-h-0 flex-1 flex-col">
      <Link href="/app" onClick={announceNewChat} className="flex min-h-11 items-center gap-3 rounded-lg bg-wash-2 px-3 text-body font-medium text-fg transition-colors duration-150 hover:bg-line md:min-h-10">
        <Plus className="size-[18px]" aria-hidden />
        New question
      </Link>
      <button
        type="button"
        onClick={openSearch}
        className="c-row mt-0.5 flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-fg-2 transition-colors duration-150 hover:bg-wash-2 hover:text-fg md:min-h-10"
      >
        <Search className="size-[18px] flex-none" aria-hidden />
        Search
        <kbd className="ml-auto font-sans text-caption text-fg-3">⌘K</kbd>
      </button>
      <nav aria-label="Console" className="flex flex-col">
        {PRIMARY.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className={top} aria-current={current(href) ? "page" : undefined}>
            <Icon className="size-[18px] flex-none" aria-hidden />
            {label}
          </Link>
        ))}
        <button
          type="button"
          aria-expanded={toolsOpen}
          aria-controls="console-more-tools"
          onClick={() => toggleFold("Tools:open")}
          className={cn("c-row", top, "group/tools")}
        >
          <Wrench className="size-[18px] flex-none" aria-hidden />
          Tools
          <ChevronRight className={cn("ml-auto size-4 text-fg-3 transition-transform duration-200", toolsOpen && "rotate-90")} aria-hidden />
        </button>
        <div id="console-more-tools" className="c-fold grid" data-open={toolsOpen ? "true" : "false"}>
          <div className="min-h-0 overflow-hidden" inert={!toolsOpen}>
            <div className="ml-[21px] flex flex-col border-l border-line pl-2">
              {MORE.map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href} className={tool} aria-current={current(href) ? "page" : undefined}>
                  <Icon className="size-4 flex-none" aria-hidden />
                  {label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </nav>
      {/* Conversations first, as in Claude; they take the free height and scroll. */}
      <div className="mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-line pt-1 [scrollbar-width:thin]">
        <Threads server={who.serverThreads} folded={folded} onFold={toggleFold} />
      </div>
      <div className="mt-2 flex items-center gap-1 border-t border-line pt-2">
        <div className="min-w-0 flex-1">
          <UserMenu who={who} />
        </div>
        <Tip label="Light or dark">
          <ThemeToggle className={iconOnly} />
        </Tip>
      </div>
    </div>
  );
}

/** A sidebar section whose title folds it away, like Claude's "Pinned ⌄" / "Recents ⌄".
 *  The height eases (grid 0fr → 1fr), so nothing jumps. */
function Fold({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  const id = React.useId();
  return (
    <section aria-label={title} className="mt-3 first:mt-1">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggle}
        className="c-fold-title group/fold flex min-h-7 items-center gap-1 rounded-md px-2.5 text-caption text-fg-3 transition-colors duration-150 hover:text-fg-2"
      >
        {title}
        <ChevronDown
          className={cn("size-3 opacity-0 transition-[transform,opacity] duration-200 group-hover/fold:opacity-100 group-focus-visible/fold:opacity-100", !open && "-rotate-90 opacity-100")}
          aria-hidden
        />
      </button>
      <div id={id} className="c-fold grid" data-open={open ? "true" : "false"}>
        <div className="min-h-0 overflow-hidden" inert={!open}>
          {children}
        </div>
      </div>
    </section>
  );
}

/** Saved conversations, re-read whenever this browser records a turn (a new thread may now be filed). */
function useSavedConversations(enabled: boolean, latest: string): SavedConversations | null {
  const [saved, setSaved] = React.useState<SavedConversations | null>(null);
  React.useEffect(() => {
    if (!enabled) return;
    let live = true;
    loadSavedConversations()
      .then((next) => { if (live) setSaved(next); })
      .catch(() => { if (live) setSaved({ phase: "unavailable", message: "Saved conversations could not be loaded." }); });
    return () => { live = false; };
  }, [enabled, latest]);
  return saved;
}

function Threads({ server, folded, onFold }: { server: boolean; folded: readonly string[]; onFold: (title: string) => void }) {
  const threads = useLocalThreads();
  const saved = useSavedConversations(server, `${threads[0]?.id}:${threads[0]?.at}`);
  const titles = useThreadTitles();
  const pins = usePinned();
  const params = useSearchParams();
  const open = params.get("c");
  // The stored list is empty on the server and during hydration, so reading the clock
  // here cannot produce a mismatch.

  const groups = server && saved?.phase === "loaded" ? saved.groups : [];
  // On the server list, local threads are only the ones no matter holds: unfiled or unsaved.
  const local = server ? unlistedLocalThreads(groups, threads) : threads;
  const all = [...groups.flatMap((g) => g.threads), ...local];
  const archivedIds = useArchived();
  const live = (list: readonly LocalThread[]) => list.filter((t) => !archivedIds.includes(t.id));
  const pinned = pins.map((id) => all.find((t) => t.id === id)).filter((t): t is LocalThread => Boolean(t) && !archivedIds.includes(t!.id));
  const unpinned = (list: readonly LocalThread[]) => live(list).filter((t) => !pins.includes(t.id));
  const archived = archivedIds.map((id) => all.find((t) => t.id === id)).filter((t): t is LocalThread => Boolean(t));
  const empty = all.length === 0;

  const rows = (list: readonly LocalThread[]) =>
    list.map((t) => (
      <ThreadRow key={t.id} thread={t} title={titles[t.id] || t.title} current={open === t.id} pinned={pins.includes(t.id)} archived={archivedIds.includes(t.id)} />
    ));
  const section = (title: string, list: readonly LocalThread[]) =>
    list.length ? (
      <Fold key={title} title={title} open={!folded.includes(title)} onToggle={() => onFold(title)}>
        {rows(list)}
      </Fold>
    ) : null;

  return (
    <div>
      {section("Pinned", pinned)}
      {groups.map((g) => section(g.matter, unpinned(g.threads)))}
      {section("Recent conversations", unpinned(local))}
      {archived.length ? (
        // Archived starts folded: it opens only once you ask for it.
        <Fold title="Archived" open={folded.includes("Archived")} onToggle={() => onFold("Archived")}>
          {rows(archived)}
        </Fold>
      ) : null}
      {server && !saved ? <p role="status" className="px-2.5 py-2 text-caption text-fg-3">Loading saved conversations…</p> : null}
      {saved?.phase === "unavailable" ? <p role="status" className="px-2.5 py-2 text-caption text-fg-2">{saved.message}</p> : null}
      {saved?.phase === "loaded" && saved.partial ? (
        <p className="px-2.5 py-2 text-caption text-fg-3">Some matters’ conversations could not be listed.</p>
      ) : null}
      {empty && (!server || saved) ? (
        <p className="px-2.5 py-3 text-caption text-fg-3">
          {server ? "Your conversations appear here. Right-click one to pin, rename or copy its link." : "Questions you ask in this browser appear here."}
        </p>
      ) : null}
    </div>
  );
}


/** Initials on ink, like a signature; a neutral outline until a name is set. */
function Avatar({ name }: { name: string | null }) {
  const initials = name
    ? name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]!.toUpperCase())
        .join("")
    : null;
  return initials ? (
    <span aria-hidden className="grid size-7 flex-none place-items-center rounded-full bg-fg text-[11px] font-semibold tracking-[0.02em] text-ground">
      {initials}
    </span>
  ) : (
    <span aria-hidden className="grid size-7 flex-none place-items-center rounded-full border border-line-control text-fg-2">
      <UserRound className="size-4" />
    </span>
  );
}

function UserMenu({ who, compact = false }: { who: Who; compact?: boolean }) {
  const { passcode, account, identity } = who;
  const [browserName] = useDisplayName();
  // A server identity wins; only the shared passcode, which has none, names you from this browser.
  const name = identity?.name ?? (passcode ? browserName : null);
  const [naming, setNaming] = React.useState(false);
  const [settings, setSettings] = React.useState(false);
  const openSearch = React.useContext(SearchCtx);
  // ⇧⌘, opens Settings, as in Claude.
  React.useEffect(() => {
    if (compact !== who.expandedMenu) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === ",") {
        e.preventDefault();
        setSettings(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [compact, who.expandedMenu]);
  const access = identity
    ? `${identity.role}${account ? "" : " · demo"}`
    : account ? "Your account" : passcode ? "Shared passcode" : "Demo · synthetic data";
  const trigger = (
    <button
      type="button"
      aria-label={name ? `Account — ${name}` : "Account"}
      className={
        compact
          ? "grid size-11 place-items-center rounded-lg transition-colors duration-150 hover:bg-wash-2 md:size-9"
          : "flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 text-left transition-colors duration-150 hover:bg-wash-2 md:min-h-10"
      }
    >
      <Avatar name={name} />
      {compact ? null : (
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="truncate text-ui font-medium text-fg">{name ?? (passcode ? "Set browser display name" : "Your account")}</span>
          <span className="truncate text-caption text-fg-3">{access}</span>
        </span>
      )}
    </button>
  );
  return (
    <>
      <DropdownMenu>
        {compact ? (
          <Tip label="Account">
            <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
          </Tip>
        ) : (
          <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
        )}
        <DropdownMenuContent side={compact ? "right" : "top"} align="start" className="w-72">
          <div className="flex items-center gap-2.5 px-2 py-2">
            <Avatar name={name} />
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate text-body font-medium text-fg">{name ?? (passcode ? "No name set" : "Your account")}</span>
              {identity?.email ? <span className="truncate text-caption text-fg-2">{identity.email}</span> : null}
              <span className="truncate text-caption text-fg-3">{access}</span>
            </span>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="min-h-9" onSelect={() => setSettings(true)}>
            <Settings className="size-4" aria-hidden />
            Settings
            <span className="ml-auto text-caption text-fg-3">⇧⌘,</span>
          </DropdownMenuItem>
          <DropdownMenuItem className="min-h-9" onSelect={() => openSearch()}>
            <Search className="size-4" aria-hidden />
            Search
            <span className="ml-auto text-caption text-fg-3">⌘K</span>
          </DropdownMenuItem>
          {passcode ? (
            <DropdownMenuItem className="min-h-9" onSelect={() => setNaming(true)}>
              <PenLine className="size-4" aria-hidden />
              {name ? "Change your name" : "What should we call you?"}
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="text-caption font-normal text-fg-3">
            {account
              ? identity
                ? "Signed in with your own account: the matters you can open and the files you upload are tied to it."
                : "Signed in with your own account, but its details could not be read just now. Reload to try again."
              : passcode
              ? "Shared passcode: your display name is stored in this browser only; it is not your account identity."
              : "Demo workspace: recorded examples and synthetic data only. No live legal research or client documents."}
          </DropdownMenuLabel>
          <form action={logoutAction}>
            <DropdownMenuItem asChild>
              <button type="submit" className="flex min-h-9 w-full items-center gap-2">
                <LogOut className="size-4" aria-hidden />
                Sign out
              </button>
            </DropdownMenuItem>
          </form>
        </DropdownMenuContent>
      </DropdownMenu>
      {passcode ? <NameDialog open={naming} onOpenChange={setNaming} /> : null}
      <SettingsDialog open={settings} onOpenChange={setSettings} email={identity?.email} access={access} />
    </>
  );
}
