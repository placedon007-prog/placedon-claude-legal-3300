"use client";

/**
 * "New question" from anywhere (sidebar, logo, header). Navigating from a saved
 * conversation to /app remounts the workspace by itself; but when the address is already
 * /app (an unsaved or incognito chat), nothing would change — so every New link also
 * announces itself, and this boundary remounts the empty workspace, which animates in.
 */
import * as React from "react";

export const NEW_CHAT_EVENT = "placedon:new-question";

export function announceNewChat(): void {
  window.dispatchEvent(new Event(NEW_CHAT_EVENT));
}

export function NewChatBoundary({ children }: { children: React.ReactNode }) {
  const [n, setN] = React.useState(0);
  React.useEffect(() => {
    const bump = () => setN((x) => x + 1);
    window.addEventListener(NEW_CHAT_EVENT, bump);
    return () => window.removeEventListener(NEW_CHAT_EVENT, bump);
  }, []);
  return <React.Fragment key={n}>{children}</React.Fragment>;
}
