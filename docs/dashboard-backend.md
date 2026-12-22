# Placedon dashboard to backend handoff

## What exists

The homepage is served from public/dashboard/index.html. The marketing pages use prepared examples. Sign-in and pilot intake use the existing Next.js routes. A rendered form says nothing about whether credentials work or an intake destination has been configured. Verify those services in staging before collecting leads. No demonstration should accept a real client file.

The routes below are proposed contracts. Map them to existing gateway verbs before adding endpoints. Start with one fictional matter per test. Record the dataset version, jurisdiction, review date and reviewer on every run.

## 1. Shared evidence and permissions

Start with a matter-scoped evidence service. Authorise the user against the firm, matter and each source on ingest, retrieval, export and reopening. Store a version identifier, original file hash, page, paragraph or timestamp, quoted text, extraction method and access rights. Include the source owner and deletion deadline. Never send client identifiers to public search by default.

POST /v1/extract-evidence should take an authorised document reference and immutable version, return a job ID, then return passages and OCR uncertainty. Block unreadable or unsupported files with a recoverable reason. Deduplicate retries by matter, document version and operation. Treat instructions inside a document as quoted material. Test a revoked permission during a job, a swapped file and two clients with the same supplier.

## 2. Research and CSR

POST /v1/research should accept a question, as-of date, jurisdiction and permitted source families. Return findings with passage IDs, missing evidence and the source edition. Each answer sentence needs its own supporting passage. Distinguish an unavailable provider from no matching law. Limit expansion to authorised sources and show excluded or unavailable collections.

For the homepage example, first read Section 135(1) for the applicability year. A qualifying ₹6 crore profit crosses ₹5 crore. Missing profit and two below-threshold measures must yield an open question. Compute spending separately with verified inputs, Section 198 adjustments and applicable rules. Use integer rupees or decimal arithmetic. For ₹3 crore, ₹6 crore and ₹6 crore the mean is ₹5 crore and 2% is ₹10 lakh before adjustments for set-off. Request prior unspent balances, company age and applicable rules before evaluating the committee. Never substitute one year's accounting profit for the three-year calculation. Test exact boundaries, missing years, a shortened history and a superseded provision.

## 3. Contract review and drafting

POST /v1/reviews should align clauses across versions by meaning and position, retaining exact old and new text. Return the responsible party, trigger, period, unit, delivery method and exceptions alongside each change. Ask for missing trigger evidence. Test 1 June plus 30 calendar days against 15 June plus 30 calendar days, with the trigger day excluded. The result must move from 1 to 15 July. A separate test must flag Akash's 60 days against a 30-day preference without calling it a breach.

POST /v1/drafts should accept only reviewed findings. Keep unresolved facts as questions. Recheck every claim after edits. Store a review version and invalidate approval when a linked document changes. Export only after a lawyer reviews the final version. No automatic sending.

## 4. Corporate Intelligence

POST /v1/investigations should accept the company identifier, person identifier, relevant date, question and selected document versions. Preserve aliases, match confidence and unresolved matches. Label effective dates separately from filing, capture and extract dates. Show document scope and provenance in every report.

Reproduce Riverstone Looms with Mira Sen. Minutes RL-M01 indicate 12 June. Register RL-R01 indicates 19 June. For 15 June return conflicting evidence with both quotes, plus a request for the signed resolution, filings and corrections. With one source return unconfirmed. With zero disable export. Do not infer signing authority from directorship. Record who resolved the conflict, why and which version supported their decision. Require renewed review after a source changes.

## 5. Microsoft 365

Word should read the selected clause, compare it with the approved playbook and propose a tracked edit. Preserve the difference between a public-information exception and the duration of confidentiality. Detect a changed selection and require a fresh comparison. Support read-only explanations if tracking is unavailable. See [Word tracked changes](https://learn.microsoft.com/office/dev/add-ins/word/manage-tracked-changes).

Outlook should start with the selected message. Ask before adding other messages and attachments. Link each statement to its sender, timestamp, message and attachment version. In the preview, the reply at 09:41 precedes draft 3 at 10:08. Do not carry approval forward. Show clause 8 and the full limitation clause before drafting a reply. Test missing attachments, quoted duplicates, revoked access and amended draft names. See [Outlook permissions](https://learn.microsoft.com/office/dev/add-ins/outlook/understanding-outlook-add-in-permissions).

## 6. Google Docs

Read only selected files. Store the revision, tab and paragraph range. Extract event labels with dates across the five Cedar records. Distinguish signing from completion before raising a contradiction. Require human confirmation before writing, and reject stale revisions. Test a collaborator editing during the review. See [Docs revision controls](https://developers.google.com/workspace/docs/api/reference/rest/v1/documents/batchUpdate).

## 7. Google Meet and Microsoft Teams

Use an authorised saved transcript and record consent and retention decisions before processing. Store speaker, language, time zone, timestamp and confidence. Distinguish offers, open questions, decisions and tasks. The 06:45 commitment is to supply the agreement by 16 June. Delivery is unverified. Keep internal notes separate from client-facing minutes. Test ambiguous speakers, corrected transcripts, translation ambiguity and deletion.

For cross-border matters, confirm parties, governing law, dispute mechanism, seat and forum separately. Retrieve approved matter records first. Offer counsel a redacted public research query and await approval. Never infer jurisdiction from the client's location. See [Meet entries](https://developers.google.com/workspace/meet/api/reference/rest/v2/conferenceRecords.transcripts.entries/get) and [Teams transcripts](https://learn.microsoft.com/en-us/graph/api/onlinemeeting-list-transcripts?view=graph-rest-1.0).

## 8. Evidence for marketing claims

Reproduce scripts/retrieval_recall.py from the backend. Report exact heading lookup separately from natural questions, legal correctness and time saved. Freeze a fresh evaluation set with ambiguous, stale and unanswerable cases. Have two qualified reviewers score supporting citations, missed issues and serious mistakes independently and resolve disagreements.

For a pilot, pair tasks of comparable difficulty and randomise order across lawyers. Include research, checking, corrections and approval in both conditions. Record minutes, answer quality, unsupported claims and abstentions. Calculate each paired reduction as 100 × (baseline minutes − assisted minutes) / baseline minutes. Exclude zero baselines with disclosure. Publish the median, uncertainty interval, number of lawyers, task count, dates, attrition and quality trade-offs. Do not publish a productivity claim until results support it. External studies are context only.

## Release checklist

Verify local authentication and intake with disposable staging records and delivery receipts. Test every preview link, mobile layout and keyboard path. Confirm source rights, law editions, model permissions, retention and deletion with the responsible reviewers. Do not describe a connector as available until a test tenant passes consent, scope, revocation, stale edits and export tests. Confirm the approved build serves both the homepage and /login on the same host.
