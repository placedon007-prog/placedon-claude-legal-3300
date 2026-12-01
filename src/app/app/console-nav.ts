import { type LucideIcon, Archive, Building2, CalendarDays, FileCheck2, FileSearch, History, PenLine, Scale, Table2, Users } from "lucide-react";

/** Grouped by the work a lawyer is doing, so the list reads in four short runs. */
export const GROUPS = [
  {
    title: "Research",
    links: [
      { href: "/app/case-law", label: "Case law", icon: Scale },
    ],
  },
  {
    title: "Documents",
    links: [
      // The route stays /app/vault so links and the backend's vault.* verbs are unchanged.
      { href: "/app/vault", label: "Wall System", icon: Archive },
      { href: "/app/document-check", label: "Document Check", icon: FileCheck2 },
      { href: "/app/contracts", label: "Contracts", icon: FileSearch },
      { href: "/app/tables", label: "Review tables", icon: Table2 },
      { href: "/app/drafts", label: "Drafts", icon: PenLine },
    ],
  },
  {
    title: "Compliance",
    links: [
      { href: "/app/calendar", label: "Calendar", icon: CalendarDays },
      { href: "/app/company", label: "Company", icon: Building2 },
    ],
  },
  {
    title: "Records",
    links: [
      { href: "/app/runs", label: "Runs", icon: History },
      { href: "/app/team", label: "Team", icon: Users },
    ],
  },
] as const;

/** Shown right under Search, as Claude shows Projects / Artifacts: the screens used most. */
export const PRIMARY_HREFS = ["/app/vault", "/app/document-check", "/app/contracts", "/app/calendar"] as const;

export interface NavLink { readonly href: string; readonly label: string; readonly icon: LucideIcon }
const ALL: readonly NavLink[] = GROUPS.flatMap((g): readonly NavLink[] => g.links);
export const PRIMARY = PRIMARY_HREFS.map((h) => ALL.find((l) => l.href === h)!);
/** Everything else, behind the "Tools" row (Claude's "Plugins" place). */
export const MORE = ALL.filter((l) => !(PRIMARY_HREFS as readonly string[]).includes(l.href));
