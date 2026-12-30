import assert from "node:assert/strict";
import test from "node:test";
import { MockGateway } from "../src/lib/gateway/mock";
import { citationGetOkSchema, turnMetadataSchema } from "../src/lib/gateway/types";
import { asOfRefusalMessage, AS_OF_OFF_MESSAGE, AS_OF_TASK_MESSAGE, formatLawDate, lawAsOfDetail, LAW_DATE_MIN, indiaToday, pastLawDate } from "../src/lib/law-as-of";

const AGM = "What is the time limit for holding an annual general meeting?";

test("only a valid past date from 1 April 2014 is sent; today or nothing means current law", () => {
  const today = "2026-11-01";
  assert.equal(pastLawDate("2022-03-12", today), "2022-03-12");
  assert.equal(pastLawDate(LAW_DATE_MIN, today), "2014-04-01");
  assert.equal(pastLawDate(today, today), undefined);
  assert.equal(pastLawDate("2026-11-02", today), undefined);
  assert.equal(pastLawDate("2014-03-31", today), undefined);
  assert.equal(pastLawDate("2022-02-30", today), undefined);
  assert.equal(pastLawDate("", today), undefined);
  assert.equal(pastLawDate(null, today), undefined);
});

test("dates read the way a lawyer writes them", () => {
  assert.equal(formatLawDate("2022-03-12"), "12 March 2022");
  assert.equal(formatLawDate("2014-04-01"), "1 April 2014");
  // 23:30 IST on 1 Nov is 18:00 UTC; 00:30 IST on 2 Nov is still 1 Nov in UTC.
  assert.equal(indiaToday(new Date("2026-11-01T18:00:00Z")), "2026-11-01");
  assert.equal(indiaToday(new Date("2026-11-01T19:00:00Z")), "2026-11-02");
});

test("near midnight IST, yesterday in India is a past date even while UTC is still on it", () => {
  const justAfterMidnightIst = new Date("2026-11-01T19:00:00Z"); // 00:30 IST, 2 Nov
  const today = indiaToday(justAfterMidnightIst);
  assert.equal(pastLawDate("2026-11-01", today), "2026-11-01", "1 Nov is sent as a past date");
  assert.equal(pastLawDate("2026-11-02", today), undefined, "2 Nov is today in India: current law");
});

test("the backend's dated block loses only the sentence the banner already shows", () => {
  assert.equal(lawAsOfDetail("Law as it stood on 1 January 2019."), "");
  assert.equal(
    lawAsOfDetail("Law as it stood on 1 January 2017. Wording that has since changed was rebuilt from India Code's amendment notes."),
    "Wording that has since changed was rebuilt from India Code's amendment notes.",
  );
  assert.equal(lawAsOfDetail("The quorum is two directors."), null);
});

test("turn metadata and citation reads accept the backend's law_as_of", () => {
  const meta = turnMetadataSchema.parse({ schema: "conversation_turn.v1", law_as_of: { date: "2017-01-01", rebuilt: true,
    sections: [{ provision: "s.149", fidelity: "PARTIAL", rebuilt: true, unknown: ["Subs. by Act 1 of 2018 for sub-section (3)"], note: "" }] } });
  assert.equal(meta.law_as_of?.sections[0].fidelity, "PARTIAL");
  const read = citationGetOkSchema.parse({ citation: { id: "c1", instrument: "Companies Act 2013", provision: "s.173", source: "corpus/x.json",
    fetched_at: "2026-08-01", sha256: "a".repeat(64), quote: "q" }, message_id: "m", reverified: true, reverified_note: "ok",
    law_as_of: { date: "2017-01-01", rebuilt: true } });
  assert.equal(read.law_as_of?.rebuilt, true);
  assert.equal(turnMetadataSchema.parse({ schema: "conversation_turn.v1" }).law_as_of, undefined, "older replies carry none");
});

test("demo: a past date before the recording's last amendment is refused as switched off", async () => {
  const r = await new MockGateway().conversationSend({ text: AGM, asOf: "2017-01-01" });
  assert.ok(r.ok);
  assert.deepEqual(r.data, { status: "REFUSED", code: "AS_OF_UNSUPPORTED", detail: "This conversation reads current law only. Ask without as_of." });
  const other = await new MockGateway().conversationSend({ text: "What is the quorum for a board meeting?", asOf: "2022-03-12" });
  assert.ok(other.ok && "code" in other.data && other.data.code === "AS_OF_UNSUPPORTED");
});

test("demo: the recorded Section 96 answer is served for a date after its last amendment, dated, and its source says so", async () => {
  const gateway = new MockGateway();
  const r = await gateway.conversationSend({ text: AGM, asOf: "2022-03-12" });
  assert.ok(r.ok && "envelope" in r.data && r.data.envelope);
  assert.equal(r.data.envelope.as_of, "2022-03-12");
  assert.equal(r.data.metadata?.law_as_of?.date, "2022-03-12");
  assert.equal(r.data.envelope.text_blocks[1]?.text, "Law as it stood on 12 March 2022.");
  const cite = r.data.envelope.citations[0];
  const read = await gateway.citationGet({ citationId: cite.id, conversationId: r.data.conversation_id, messageId: r.data.message_id, expected: cite, lawDate: "2022-03-12" });
  assert.ok(read.ok && "reverified" in read.data);
  assert.deepEqual(read.data.law_as_of, { date: "2022-03-12", rebuilt: false });
  const today = await gateway.conversationSend({ text: AGM });
  assert.ok(today.ok && "envelope" in today.data);
  assert.equal(today.data.metadata?.law_as_of, undefined, "today's law carries no past date");
});

test("the gateway client sends as_of only when given a date", async () => {
  const { HttpGateway } = await import("../src/lib/gateway/http");
  const original = globalThis.fetch;
  const bodies: Record<string, unknown>[] = [];
  globalThis.fetch = async (_url, init) => {
    bodies.push(JSON.parse(String(init?.body)));
    return Response.json({ status: "REFUSED", code: "AS_OF_UNSUPPORTED", detail: "This conversation reads current law only. Ask without as_of." });
  };
  try {
    const gw = new HttpGateway("http://localhost:8021", "fixture-key");
    await gw.conversationSend({ text: "What is the quorum?", requestId: "asof-test-0001", asOf: "2022-03-12" });
    await gw.conversationSend({ text: "What is the quorum?", requestId: "asof-test-0002" });
  } finally { globalThis.fetch = original; }
  assert.equal(bodies[0].as_of, "2022-03-12");
  assert.equal("as_of" in bodies[1], false);
});

test("a past-date refusal is told in plain words: switched off, or not for this task", () => {
  assert.equal(asOfRefusalMessage("This conversation reads current law only. Ask without as_of."), AS_OF_OFF_MESSAGE);
  assert.equal(asOfRefusalMessage("Past dates apply only to research questions about the Companies Act. Ask without as_of for this task."), AS_OF_TASK_MESSAGE);
});

test("the same citation in three answers reopens under its own date even in reverse order", async () => {
  const gateway = new MockGateway();
  const targets = [];
  let conversationId: string | undefined;
  for (const asOf of ["2022-03-12", "2024-05-10", undefined]) {
    const result = await gateway.conversationSend({ text: AGM, asOf, conversationId });
    assert.ok(result.ok && "envelope" in result.data && result.data.envelope);
    const cite = result.data.envelope.citations[0];
    conversationId = result.data.conversation_id;
    targets.push({ citationId: cite.id, conversationId, messageId: result.data.message_id, expected: cite, lawDate: asOf });
  }
  assert.equal(new Set(targets.map((t) => t.citationId)).size, 1);
  assert.equal(new Set(targets.map((t) => t.messageId)).size, 3);
  for (const target of [...targets].reverse()) {
    const read = await gateway.citationGet(target);
    assert.ok(read.ok && "reverified" in read.data && read.data.reverified);
    assert.equal(read.data.message_id, target.messageId);
    assert.equal(read.data.law_as_of?.date, target.lawDate);
  }
  for (const change of [{messageId: targets[1].messageId}, {conversationId: "other"}, {lawDate: undefined},
    {expected: {...targets[0].expected, quote: "Different passage"}}]) {
    const read = await gateway.citationGet({...targets[0], ...change});
    assert.ok(read.ok && "code" in read.data && read.data.code === "NOT_FOUND");
  }
});

test("the AGM example distinguishes the first deadline, later meetings and extensions", async () => {
  const { default: example } = await import("../src/lib/gateway/fixtures/conversation.json", { with: { type: "json" } });
  const { text_blocks, citations } = example.send_answered.envelope;
  const text = text_blocks[0].text;
  assert.match(text, /first annual general meeting within nine months/);
  assert.match(text, /six months.*fifteen months/);
  assert.match(text, /special reason.*three extra months.*unavailable for the first meeting/);
  assert.match(citations[0].quote, /other than a One Person Company/);
  assert.match(citations[1].quote, /other than the first annual general meeting/);
  for (const [i, span] of [...text.matchAll(/\[(\d+):(\d+)\]/g)].entries()) {
    assert.equal(citations[i].quote.length, Number(span[2]) - Number(span[1]));
  }
});
