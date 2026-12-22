import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { hasSession } from "@/lib/auth/session";
import { safeNextPath } from "@/lib/auth/next-path";
import { authMode, sessionConfigurationIssue } from "@/lib/auth/config";
import { PlacedonMark } from "@/components/brand/placedon-mark";
import { AccountForm } from "./account-form";
import { LoginForm } from "./login-form";
import "../app/app.css";
import "./login.css";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[]; ended?: string; invited?: string }> }) {
  if (await hasSession()) redirect("/app");
  const { next, ended, invited } = await searchParams;
  // Where sign-in returns to. Validated here so the form only ever carries a safe path.
  const nextPath = safeNextPath(typeof next === "string" ? next : undefined);
  const configurationIssue = sessionConfigurationIssue();
  const mode = authMode();

  return (
    <div className="console auth">
      <main className="auth-panel">
        <div className="auth-card">
          <Link href="/" className="auth-home" aria-label="Placedon home">
            <PlacedonMark className="auth-mark" />
            Placedon
          </Link>
          <h1 className="auth-title">Sign in</h1>
          {ended ? <p className="auth-status" role="status">Your session ended. Sign in again to continue.</p> : null}
          {invited ? <p className="auth-status" role="status">Your account is ready. Sign in with the email your invite was sent to.</p> : null}
          <p className="auth-lede">
            {mode === "accounts"
              ? "Use the email address on your invitation."
              : "Enter the passcode your team shared with you."}
          </p>

          {configurationIssue ? (
            <p className="auth-status" role="status">
              <span className="auth-status-key">Not configured</span>
              {configurationIssue}
            </p>
          ) : mode === "accounts" ? (
            <>
              <AccountForm next={nextPath} />
              <details className="auth-alt">
                <summary>Use the workspace passcode</summary>
                <LoginForm compact next={nextPath} />
              </details>
            </>
          ) : (
            <LoginForm next={nextPath} />
          )}

          <p className="auth-help">
            New to Placedon?{" "}
            <Link href="/waitlist?intent=pilot">Request a pilot</Link>
          </p>
        </div>
        <footer className="auth-legal">
          <Link href="/privacy">Privacy</Link>
          <span aria-hidden="true">·</span>
          <Link href="/terms">Terms</Link>
          <span aria-hidden="true">·</span>
          <Link href="/security">Security</Link>
        </footer>
      </main>
    </div>
  );
}
