"use client";
import { useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { requestSchema } from "@/lib/request-schema";
import Link from "next/link";
import { formContent } from "@/lib/placedon-content/content/waitlist";
import type { FormFieldCopy } from "@/lib/placedon-content/content/types";
import { track } from "@/lib/track";
type Intent = "waitlist" | "pilot";

/**
 * Web3Forms access key — submissions are delivered to the operator's inbox
 * (placedon007@gmail.com) server-side, so they arrive regardless of the
 * visitor's device or mail app. The key is public by design (it lives in the
 * client form); it only authorises delivery to the configured inbox.
 */
const WEB3FORMS_ACCESS_KEY = "2fc8ec09-4cad-46fe-96ee-a67b244a616e";
export function RequestForm({
  enabled,
  noticeVersion,
  consentVersion,
}: {
  enabled: boolean;
  noticeVersion: string;
  consentVersion: string;
}) {
  const query = useSearchParams();
  const selected = query.get("intent") === "waitlist" ? "waitlist" : "pilot";
  const [submitted, setSubmitted] = useState<Intent | null>(null);
  const [success, setSuccess] = useState<Intent | null>(null);
  const intent = success ?? submitted ?? selected;
  const [role, setRole] = useState("");
  const [reference, setReference] = useState("");
  const [workflow, setWorkflow] = useState(
    query.get("task") === "payment" ? "Compare invoice and acceptance dates across two payment clauses." : "",
  );
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [invalid, setInvalid] = useState<string[]>([]);
  const requestId = useRef<string | null>(null);
  const fingerprint = useRef("");
  const form = useRef<HTMLFormElement>(null);
  const started = useRef(false);
  const copy = formContent.purposes[intent];
  function markStart() {
    if (started.current) return;
    started.current = true;
    track("form_start", { intent });
  }
  function changeIntent(next: Intent) {
    if (pending) return;
    const url = new URL(window.location.href);
    url.searchParams.set("intent", next);
    window.history.pushState(null, "", url);
    started.current = false;
    setInvalid([]);
    setFeedback("");
    requestId.current = null;
    const box = form.current?.elements.namedItem(
      "requestConsent",
    ) as HTMLInputElement | null;
    if (box) box.checked = false;
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formEl = event.currentTarget;
    if (!formEl.checkValidity()) {
      formEl.reportValidity();
      return;
    }

    setFeedback("");
    setInvalid([]);
    const data = new FormData(formEl);
    const payload = {
      ...Object.fromEntries(data),
      intent,
      requestConsent: data.get("requestConsent") === "on",
      productUpdatesConsent: data.get("productUpdatesConsent") === "on",
      noticeVersion,
      consentVersion,
    };
    const nextFingerprint = JSON.stringify(payload);
    if (!requestId.current || fingerprint.current !== nextFingerprint) {
      requestId.current = crypto.randomUUID();
      fingerprint.current = nextFingerprint;
    }
    const parsed = requestSchema.safeParse({ ...payload, requestId: requestId.current });
    if (!parsed.success) {
      const fields = parsed.error.issues.map(issue => String(issue.path[0]));
      setInvalid(fields);
      setFeedback("Please check the highlighted fields before sending.");
      const field = formEl.elements.namedItem(fields[0]);
      if (field instanceof HTMLElement) field.focus();
      return;
    }
    const body = parsed.data;
    setReference(body.requestId);
    setSubmitted(intent);
    setPending(true);
    if (!enabled) {
      const label = intent === "pilot" ? "Pilot request" : "Register interest";
      const delivery: Record<string, string> = {
        access_key: WEB3FORMS_ACCESS_KEY,
        subject: `Placedon: ${label}`,
        from_name: "Placedon website",
        request_type: label,
        request_id: body.requestId,
        request_consent: "yes",
        consent_version: body.consentVersion,
        notice_version: body.noticeVersion,
        email: body.email,
        name: body.name,
        organisation: body.organisation,
        role: body.role,
        product_updates:
          data.get("productUpdatesConsent") === "on" ? "yes" : "no",
      };
      if (body.intent === "pilot") delivery.workflow = body.workflow;
      try {
        const response = await fetch("https://api.web3forms.com/submit", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(delivery),
          signal: AbortSignal.timeout(20000),
        });
        const result = await response.json();
        if (response.ok && result.success) {
          track("generate_lead", { intent });
          track("request_submitted", { intent });
          setSuccess(intent);
        } else {
          setFeedback(formContent.errors.storageFailure.description);
        }
      } catch {
        setFeedback(formContent.errors.networkUncertain.description);
      } finally {
        setPending(false);
        setSubmitted(null);
      }
      return;
    }

    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(20000),
      });
      const result = await response.json();
      if (
        response.ok &&
        result.stored === true &&
        result.requestId === requestId.current
      ) {
        setSuccess(intent);
        track("request_submitted", { intent });
        if (result.emailStatus === "failed")
          setFeedback(formContent.successEmailFailed);
        else if (result.emailStatus !== "sent")
          setFeedback(formContent.successEmailPending);
      } else {
        const key = result.error as keyof typeof formContent.errors;
        setFeedback(
          formContent.errors[key]?.description ??
            formContent.errors.storageFailure.description,
        );
        if (Array.isArray(result.fields)) {
          const fields = result.fields.filter(
            (field: unknown): field is string => typeof field === "string",
          );
          setInvalid(fields);
          const first = form.current?.elements.namedItem(
            fields[0],
          ) as HTMLElement | null;
          requestAnimationFrame(() => first?.focus());
        }
      }
    } catch {
      setFeedback(formContent.errors.networkUncertain.description);
    } finally {
      setPending(false);
      setSubmitted(null);
    }
  }
  if (success)
    return (
      <div className="request-form" role="status">
        <p className="eyebrow">Request received</p>
        <h2>{copy.success.title}</h2>
        <p>{enabled ? copy.success.description : "Your request was accepted for delivery. Access is subject to review."}</p>
        <p className="pilot-reference">Request reference<br />{reference}</p>
        {feedback && <p className="form-feedback">{feedback}</p>}
        <Link className="text-link" href={copy.success.action.href}>
          {copy.success.action.label}
        </Link>
      </div>
    );
  return (
    <form
      ref={form}
      className="request-form"
      onSubmit={submit}
      onFocusCapture={markStart}
      aria-label={formContent.formLabel}
    >
      <h1 className="auth-title">{copy.label}</h1>
      <p className="pilot-intro">
        {intent === "pilot" ? "Tell us about one task your team would like to try." : copy.description}
      </p>
      <fieldset
        disabled={pending}
        style={{ border: 0, padding: 0, margin: 0 }}
      >
        <legend className="sr-only">Contact details and consent</legend>
        {(copy.fields as readonly FormFieldCopy[]).map((field) => (
          <div className="field" data-field={field.name} key={field.name}>
            <label htmlFor={field.name}>
              {field.label}
              <span>{field.required ? "Required" : "Optional"}</span>
            </label>
            {field.type === "select" ? (
              <select
                id={field.name}
                name={field.name}
                value={role}
                onChange={event => setRole(event.target.value)}
                aria-describedby={`${field.name}-help`}
                aria-invalid={invalid.includes(field.name)}
              >
                {field.options?.map((option) => (
                  <option value={option.value} key={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            ) : field.type === "textarea" ? (
              <textarea
                id={field.name}
                name={field.name}
                required={field.required}
                maxLength={field.maxLength}
                placeholder="For example, compare notice periods across three supplier agreements."
                value={workflow}
                onChange={event => setWorkflow(event.target.value)}
                rows={2}
                aria-describedby={`${field.name}-help`}
                aria-invalid={invalid.includes(field.name)}
              />
            ) : (
              <input
                id={field.name}
                name={field.name}
                type={field.type}
                required={field.required}
                maxLength={field.maxLength}
                placeholder={field.example}
                autoComplete={field.autocomplete}
                aria-describedby={`${field.name}-help`}
                aria-invalid={invalid.includes(field.name)}
              />
            )}
            <p id={`${field.name}-help`} className="field-help">
              {field.name === "workflow" ? "Leave out client names, case numbers and confidential details." : field.help}
            </p>
            {invalid.includes(field.name) && (
              <p className="field-error">Review this field and try again.</p>
            )}
          </div>
        ))}
        {intent === "pilot" && (
          <details className="pilot-plan">
            <summary>How would we test this workflow?</summary>
            <p>{role.includes("company-secretary")
                ? "Try a fictional board appointment. Compare the minutes with the register and check whether the reviewer flags conflicting dates."
                : role === "advocate"
                  ? "Start with a public provision. Have a colleague check the wording, effective date and exceptions against the original."
                  : "Choose one fictional matter. Write down the result you expect and the evidence a reviewer should check."} Measure time through sign-off and record every correction.</p>
          </details>
        )}
        <div className="honeypot" aria-hidden="true">
          <label htmlFor="website">Leave this field empty</label>
          <input
            id="website"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            defaultValue=""
          />
        </div>
        <div className="checkbox-row">
          <input
            type="checkbox"
            key={intent}
            id="requestConsent"
            name="requestConsent"
            required
          />
          <label htmlFor="requestConsent">{copy.consent.label}</label>
        </div>
        <div className="checkbox-row">
          <input
            type="checkbox"
            id="productUpdatesConsent"
            name="productUpdatesConsent"
          />
          <label htmlFor="productUpdatesConsent">
            {formContent.optionalUpdates.label}
          </label>
        </div>
      </fieldset>
      {feedback && (
        <div className="form-feedback" role="alert">
          {feedback}
        </div>
      )}
      <button
        className="auth-submit"
        type="submit"
        disabled={pending}
      >
        {pending ? copy.pendingLabel : copy.submitLabel}
      </button>
      <div className="pilot-switch">
        {intent === "pilot" ? "Only looking for updates?" : "Have a task in mind?"}{" "}
        <button type="button" disabled={pending} onClick={() => changeIntent(intent === "pilot" ? "waitlist" : "pilot")}>
          {intent === "pilot" ? "Register interest" : "Request a pilot"}
        </button>
      </div>
      <p className="form-smallprint">
        No payment required. A request doesn’t guarantee access.
        <br />
        <Link href="/privacy">Privacy policy</Link> ·{" "}
        <Link href="/terms">Terms</Link>
      </p>
      <span className="sr-only" role="status">
        {pending ? formContent.progressAnnouncement : ""}
      </span>
    </form>
  );
}
