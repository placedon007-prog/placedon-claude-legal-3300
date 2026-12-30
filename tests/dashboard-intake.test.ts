import assert from "node:assert/strict";
import test from "node:test";
import { requestSchema } from "../src/lib/request-schema";

const sample = {
  requestId: crypto.randomUUID(), intent: "pilot", email: " pilot@example.org ",
  website: "", requestConsent: true, consentVersion: "v1", noticeVersion: "v1",
};

test("pilot normalises input and strips the task on interest requests", () => {
  const pilot = requestSchema.parse({ ...sample, workflow: "  Review clauses  " });
  assert.equal(pilot.email, "pilot@example.org");
  assert.ok(pilot.intent === "pilot");
  assert.equal(pilot.workflow, "Review clauses");
  assert.equal("workflow" in requestSchema.parse({ ...pilot, intent: "waitlist" }), false);
});

test("pilot validates consent, whitespace, Unicode and oversized input", () => {
  for (const workflow of ["    ", "क".repeat(1201), "x".repeat(1000000)]) {
    assert.equal(requestSchema.safeParse({ ...sample, workflow }).success, false);
  }
  const max = { ...sample, workflow: "क".repeat(1200) };
  assert.equal(requestSchema.safeParse(max).success, true);
  assert.equal(requestSchema.safeParse({ ...max, requestConsent: false }).success, false);
});
