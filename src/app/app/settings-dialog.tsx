"use client";

/**
 * Settings, after Claude's: one window, plain rows — label on the left, control on the
 * right. Everything here is kept in this browser only.
 */
import * as React from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cleanName } from "@/lib/greeting";
import { cn } from "@/lib/utils";
import { useConsoleTheme, useDisplayName } from "./local-store";

export function SettingsDialog({
  open,
  onOpenChange,
  email,
  access,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  email?: string | null;
  access: string;
}) {
  const [name, setName] = useDisplayName();
  const [theme, setTheme] = useConsoleTheme();
  const [draft, setDraft] = React.useState(name ?? "");
  const [problem, setProblem] = React.useState<string | null>(null);

  const saveName = () => {
    if (!draft.trim()) {
      setName(null);
      setProblem(null);
      return;
    }
    const clean = cleanName(draft);
    if (!clean) return setProblem("Use letters and spaces, up to 40 characters.");
    setProblem(null);
    setName(clean);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) {
          setDraft(name ?? "");
          setProblem(null);
        }
        onOpenChange(o);
      }}
    >
      <DialogContent className="gap-0 p-0 sm:max-w-[640px]">
        <DialogHeader className="border-b border-line px-6 py-4">
          <DialogTitle className="text-body font-medium">Settings</DialogTitle>
          <DialogDescription className="sr-only">Profile and appearance, kept in this browser.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col px-6 pt-2 pb-6">
          <h3 className="pt-4 pb-1 text-body font-medium text-fg">Profile</h3>
          <Row label="What should Placedon call you?" note="Used for the welcome line only.">
            <div className="flex flex-col items-end gap-1">
              <input
                aria-label="What should Placedon call you?"
                value={draft}
                maxLength={40}
                placeholder="Your first name"
                onChange={(e) => setDraft(e.target.value)}
                onBlur={saveName}
                onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
                className="bare h-9 w-56 rounded-lg border border-line-2 bg-wash px-3 text-ui text-fg outline-none focus-visible:border-fg"
              />
              {problem ? <p role="alert" className="text-caption text-fg">{problem}</p> : null}
            </div>
          </Row>
          {email ? (
            <Row label="Email">
              <span className="text-ui text-fg-2">{email}</span>
            </Row>
          ) : null}
          <Row label="Access">
            <span className="text-ui text-fg-2">{access}</span>
          </Row>

          <h3 className="pt-6 pb-1 text-body font-medium text-fg">Appearance</h3>
          <Row label="Theme" note="Black on white, or white on black.">
            <div role="radiogroup" aria-label="Theme" className="flex rounded-lg border border-line-2 p-0.5">
              {(["light", "dark"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={theme === t}
                  onClick={() => {
                    document.documentElement.classList.toggle("console-dark", t === "dark");
                    setTheme(t);
                  }}
                  className={cn(
                    "c-chip min-h-8 rounded-md px-3 capitalize text-fg-2 transition-colors duration-150 hover:text-fg",
                    theme === t && "bg-wash-2 text-fg",
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </Row>

          <h3 className="pt-6 pb-1 text-body font-medium text-fg">Keyboard</h3>
          <Row label="Search conversations and screens">
            <kbd className="rounded-[4px] border border-line-2 px-1.5 font-sans text-caption text-fg-2">⌘ K</kbd>
          </Row>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Row({ label, note, children }: { label: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-6 border-b border-line py-3 last:border-b-0">
      <div className="min-w-0">
        <p className="text-ui text-fg">{label}</p>
        {note ? <p className="text-caption text-fg-3">{note}</p> : null}
      </div>
      {children}
    </div>
  );
}
