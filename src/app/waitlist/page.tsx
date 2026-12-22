import Link from "next/link";
import { PlacedonMark } from "@/components/brand/placedon-mark";
import { RequestForm } from "@/components/request-form";
import "../app/app.css";
import "../login/login.css";
import { intakeConfiguration } from "@/lib/intake";
import { formContent } from "@/lib/placedon-content/content/waitlist";
import { pageMetadata } from "@/lib/seo";
import "./waitlist.css";

export function generateMetadata() {
  return pageMetadata("/waitlist");
}

export default async function WaitlistPage({
  searchParams,
}: {
  searchParams: Promise<{ intent?: string }>;
}) {
  const { intent } = await searchParams;
  const initialIntent = intent === "waitlist" ? "waitlist" : "pilot";
  const { enabled, noticeVersion, consentVersion } = intakeConfiguration();

  return (
    <div className="console auth pilot-access">
      <main id="main-content" className="auth-panel">
        <div className="pilot-top">
          <Link className="auth-home" href="/" aria-label="Placedon home">
            <PlacedonMark className="auth-mark" />Placedon
          </Link>
          <Link href="/login">Sign in</Link>
        </div>
        <RequestForm
          initialIntent={initialIntent}
          enabled={enabled}
          noticeVersion={noticeVersion || formContent.privacyNoticeVersion}
          consentVersion={consentVersion || formContent.consentVersion}
        />
      </main>
    </div>
  );
}
