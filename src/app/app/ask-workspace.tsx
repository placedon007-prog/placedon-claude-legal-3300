"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Briefcase, FileText, Ghost, Plus } from "lucide-react";
import { PromptBox, type AttachOutcome, type ComposerHandle, type ComposerTool, type DocumentLookup, type WebMode } from "@/components/ui/prompt-box";
import type { CitationGroup } from "@/lib/thread";
import { chosenOrDefault, toggleSource } from "@/lib/sources";
import { conversationPollDelay, conversationTurns, restoreQueued, stillQueued } from "@/lib/conversation";
import { draftableAnswerKey } from "@/lib/draft-source";
import { threadDocuments, type ThreadDocument } from "@/lib/thread-documents";
import { documentReadinessAction, findDocumentsAction, loadComposerContext, sendAction, webResearchAction, type ComposerContext, type MatterHistory, type ThreadLoad, type TurnState } from "./actions";
import { vaultUploadAction } from "./vault/actions";
import { TurnView, type Turn } from "./answer";
import { SourcePanel, type OpenSource } from "./source-panel";
import { NEW_THREAD, recordActivity, rememberCarried, rememberedCarried, rememberQueued, rememberedQueued, rememberThread, rememberThreadSources, stashResume, takeResume, useThreadSources } from "./local-store";
import { MatterHistoryMenu } from "./matter-history";
import { Welcome } from "./welcome";
import { ConversationTitle, autoTitle } from "./conversation-title";
import { announceNewChat } from "./new-chat";
import { flushSync } from "react-dom";

const INTERRUPTED: TurnState = { phase: "failed", error: { kind: "transport_error", route: "/v2/conversation/send", message: "The connection was interrupted." } };

/** The console URL for a thread — the path a sign-in detour returns to. */
function consolePath(conversationId: string | null): string {
  return conversationId ? `/app?c=${encodeURIComponent(conversationId)}` : "/app";
}

/** Dock only when the actual space left by the navigation can hold both reading columns. */
function useDocked(ref: React.RefObject<HTMLDivElement | null>): boolean {
  const [docked, setDocked] = React.useState(false);
  React.useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setDocked(entry.contentRect.width >= 1144));
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return docked;
}

async function lookupDocuments(query: string): Promise<DocumentLookup> {
  const result = await findDocumentsAction(query);
  if (result.phase === "found") return { ok: true, hits: result.hits, note: "Search covers your organisation's documents. Matter access is checked when you send." };
  return { ok: false, message: result.phase === "refused" ? result.detail : "Document search is temporarily unavailable. Try again." };
}

/** One answer check may not hold the poll longer than this; a slow one is retried. */
const POLL_TIMEOUT_MS = 20_000;

export function AskWorkspace({ initialConversationId, initialTurns, initialMatterId = null,
  title = "New conversation", demo = false, pastDates = false, sharedPasscode = false, initialHistory = null, loadProblem, composer: initialContext,
}: {
  initialHistory?: MatterHistory | null;
  demo?: boolean;
  /** Past-date answers are switched on for this deployment; otherwise no date chip. */
  pastDates?: boolean;
  sharedPasscode?: boolean;
  initialConversationId: string | null;
  initialTurns: readonly Turn[];
  initialMatterId?: string | null;
  title?: string;
  loadProblem: string | null;
  composer: ComposerContext;
}) {
  const [context, setContext] = React.useState(initialContext);
  const [conversationId, setConversationId] = React.useState(initialConversationId);
  const [incognito, setIncognito] = React.useState(false);
  const [turns, setTurns] = React.useState<readonly Turn[]>(() => restoreQueued(initialTurns, rememberedQueued()));
  // Live, not computed once: the composer remounts when the empty-thread layout gives way to
  // the thread layout, and it reads this value when it mounts.
  const [carried, setCarried] = React.useState(() => rememberedCarried(initialConversationId) ?? threadDocuments(initialTurns));
  const [source, setSource] = React.useState<OpenSource | null>(null);
  const [tool, setTool] = React.useState<ComposerTool>("research");
  const [matterId, setMatterId] = React.useState(initialMatterId);
  /** A past date picked in the composer; kept for follow-ups until changed back to today. */
  const [asOf, setAsOf] = React.useState<string | null>(null);
  const [sending, setSending] = React.useState(false);
  const [refreshingSources, setRefreshingSources] = React.useState(false);
  const router = useRouter();
  const composerApi = React.useRef<ComposerHandle>(null);
  const sourceRefreshInFlight = React.useRef(false);
  const requestInFlight = React.useRef(false);
  const lifetime = React.useRef(0);
  React.useEffect(() => {
    lifetime.current += 1;
    return () => { lifetime.current += 1; };
  }, []);
  // Returning from a sign-in detour: put the parked question back in the composer, on the
  // thread it was typed on. Imperative + client-only, so it never fights SSR hydration.
  React.useEffect(() => {
    const draft = takeResume(window.location.pathname + window.location.search);
    if (draft) composerApi.current?.setText(draft);
    try {
      const oldWebDraft = sessionStorage.getItem("placedon-web-draft");
      if (oldWebDraft) {
        const timer = window.setTimeout(() => {
          setTool("web");
          composerApi.current?.setText(oldWebDraft.slice(0, 800));
          sessionStorage.removeItem("placedon-web-draft");
        }, 0);
        return () => window.clearTimeout(timer);
      }
    } catch { /* An old bookmark still opens the conversation without tab storage. */ }
  }, []);
  const workspaceRef = React.useRef<HTMLDivElement>(null);
  const composerRef = React.useRef<HTMLDivElement>(null);
  const endRef = React.useRef<HTMLDivElement>(null);
  const docked = useDocked(workspaceRef);
  const bodies = context.sources.phase === "loaded" ? context.sources.bodies : [];
  const [storedSources, storeSources] = useThreadSources(conversationId ?? NEW_THREAD);
  const lastSources = initialTurns.findLast((turn) => turn.state?.phase === "answered" && turn.state.sources)?.state;
  const initialSources = lastSources?.phase === "answered" ? lastSources.sources?.picked : undefined;
  const chosen = chosenOrDefault(bodies, storedSources ?? initialSources);
  const activeMatter = context.matters.find((matter) => matter.matter_id === matterId);
  const queuedSignature = turns.flatMap((turn) => turn.state?.phase === "queued" ? [turn.key] : []).join(",");
  const latestCitedAnswer = draftableAnswerKey(turns);
  const pending = sending || Boolean(queuedSignature);
  // An interrupted response may already have created a conversation on the server.
  // Recover that exact request before allowing another write in this workspace.
  const uncertain = turns.find((turn) => turn.state?.phase === "failed");

  // Read the persisted conversation until the queued assistant message has its envelope.
  // Hidden tabs do no work; a request never overlaps the previous poll.
  React.useEffect(() => {
    if (!conversationId || !queuedSignature) return;
    let live = true;
    const started = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      let busySeconds: number | undefined;
      if (document.visibilityState !== "hidden") {
        try {
          const response = await fetch(`/app/thread/${encodeURIComponent(conversationId)}`, {
            cache: "no-store", signal: AbortSignal.timeout(POLL_TIMEOUT_MS),
          });
          const loaded = await response.json() as ThreadLoad;
          if (live && loaded.phase === "loaded") {
            const fresh = conversationTurns(conversationId, loaded.messages);
            setTurns((current) => current.map((turn) => {
              if (turn.state?.phase !== "queued") return turn;
              const oldRun = turn.state.runId;
              const match = fresh.find((next) => next.key === turn.key || oldRun && next.state?.phase === "answered" && next.state.envelope.run_id === oldRun);
              return match?.state?.phase === "answered" ? { ...turn, state: match.state }
                : { ...turn, state: stillQueued(turn.state, match?.state?.phase === "queued" ? match.state.steps : undefined) };
            }));
          } else if (live && loaded.phase === "refused") {
            const note = loaded.code === "SESSION_EXPIRED"
              ? "Your session has ended. Sign in, then reopen this conversation to recover the answer."
              : "This conversation cannot be reopened with your current access. Reopen it after access is restored; its outcome has not been confirmed.";
            setTurns((all) => all.map((turn) => turn.state?.phase === "queued" ? { ...turn, state: { ...turn.state, note } } : turn));
            return;
          } else if (live && loaded.phase === "failed") {
            const busy = loaded.error.status === 429 || loaded.error.status === 503;
            if (busy) busySeconds = loaded.error.retryAfterSeconds ?? 5;
            const note = busy
              ? "The service is busy. Your saved request remains queued; checking again shortly."
              : "Connection interrupted. Your saved request continues; reconnecting.";
            setTurns((all) => all.map((turn) => turn.state?.phase === "queued" ? { ...turn, state: { ...turn.state, note } } : turn));
          }
        } catch {
          if (live) setTurns((all) => all.map((turn) => turn.state?.phase === "queued" ? { ...turn, state: { ...turn.state, note: "Connection interrupted. Your saved request continues; reconnecting." } } : turn));
        }
      }
      if (live) timer = setTimeout(poll, conversationPollDelay(Date.now() - started, busySeconds) + Math.floor(Math.random() * 400));
    };
    timer = setTimeout(poll, 1500);
    return () => { live = false; clearTimeout(timer); };
  }, [conversationId, queuedSignature]);

  const openSource = React.useCallback((group: CitationGroup, activeId: string | null, cid: string) => {
    setSource({ conversationId: cid, group, activeId });
  }, []);

  /** The first question moves the composer from the middle of the screen to the bottom:
   *  one view transition (the console's one orchestrated moment). Later turns just rise in. */
  function morph(update: () => void) {
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (turns.length === 0 && doc.startViewTransition && !reduce) doc.startViewTransition(() => flushSync(update));
    else update();
  }

  async function send(text: string, selectedTool: Exclude<ComposerTool, "web">, fileIds: readonly string[], retry?: Turn, restart = false,
    documents: readonly ThreadDocument[] = []) {
    if (requestInFlight.current || queuedSignature) return;
    if (uncertain && (uncertain.key !== retry?.key || restart)) return;
    if (restart && !retry?.request) return;
    requestInFlight.current = true;
    const generation = lifetime.current;
    const key = restart ? crypto.randomUUID() : retry?.key ?? crypto.randomUUID();
    const request = retry?.request
      ? { ...retry.request, conversationId: restart ? conversationId : retry.request.conversationId }
      : { text, tool: selectedTool, fileIds, sources: chosen, matterId, conversationId, asOf };
    if ((!retry || restart) && !incognito) recordActivity(new Date());
    // Before the turn is added: adding the first turn swaps the composer into the thread
    // layout, and the new composer reads `carried` once, when it mounts.
    if (!retry) setCarried(documents);
    setSending(true);
    morph(() => setTurns((all) => retry && !restart ? all.map((turn) => turn.key === key ? { ...turn, state: null } : turn) : [...all, { key, question: text, state: null, request }]));
    requestAnimationFrame(() => endRef.current?.scrollIntoView({ block: "end", behavior: "instant" }));
    try {
      const state = await sendAction({ conversationId: request.conversationId, requestId: key,
        text: request.text, fileIds: request.fileIds, sources: request.sources.length ? request.sources : undefined,
        matterId: request.matterId, taskOverride: request.tool === "draft" ? "DRAFT" : undefined,
        asOf: request.asOf ?? undefined });
      if (lifetime.current !== generation) return;
      if (state.phase === "signed_out") {
        // The session ended. Do NOT print "sign in" into the thread as if it were the answer:
        // park the draft, drop the empty turn, and route to sign-in, returning here after.
        const path = consolePath(request.conversationId);
        stashResume(path, request.text);
        setTurns((all) => all.filter((turn) => turn.key !== key));
        router.push(`/login?next=${encodeURIComponent(path)}`);
        return;
      }
      // Past dates switched off (or an older gateway): nothing was saved, so the question
      // goes back into the composer to send again for today's law.
      if (state.phase === "refused" && state.code === "AS_OF_UNSUPPORTED") {
        composerApi.current?.setText(request.text);
        setAsOf(null);
      }
      const shown = state.phase === "queued" ? { ...state, queuedAt: Date.now() } : state;
      if (shown.phase === "queued") rememberQueued({ key, runId: shown.runId, progress: shown.progress ?? "", queuedAt: shown.queuedAt ?? Date.now() });
      setTurns((all) => all.map((turn) => turn.key === key ? { ...turn, state: shown } : turn));
      if (state.phase === "answered" || state.phase === "queued") {
        setConversationId(state.conversationId);
        setMatterId(request.matterId);
        // Incognito: nothing about this conversation is kept in this browser (no history
        // entry, no sidebar row, no address-bar link to reopen it).
        if (!incognito) {
          rememberThread(state.conversationId, text);
          if (!retry) rememberCarried(state.conversationId, documents);
          rememberThreadSources(state.conversationId, request.sources);
          window.history.replaceState(null, "", `/app?c=${encodeURIComponent(state.conversationId)}`);
        }
      }
    } catch {
      if (lifetime.current === generation) setTurns((all) => all.map((turn) => turn.key === key ? { ...turn, state: INTERRUPTED } : turn));
    } finally {
      requestInFlight.current = false;
      if (lifetime.current === generation) setSending(false);
    }
  }

  async function sendWeb(text: string, mode: WebMode, consent: boolean) {
    if (requestInFlight.current || !consent || text.length > 800) return;
    requestInFlight.current = true;
    const generation = lifetime.current;
    const key = crypto.randomUUID();
    if (!incognito) recordActivity(new Date());
    setSending(true);
    morph(() => setTurns((all) => [...all, { key, question: text, state: null, web: { state: null, mode } }]));
    requestAnimationFrame(() => endRef.current?.scrollIntoView({ block: "end", behavior: "instant" }));
    try {
      const result = await webResearchAction({ query: text, mode, externalSearchConsent: consent });
      if (lifetime.current !== generation) return;
      if (result.phase === "signed_out") {
        const path = consolePath(conversationId);
        stashResume(path, text);
        setTurns((all) => all.filter((turn) => turn.key !== key));
        router.push(`/login?next=${encodeURIComponent(path)}`);
        return;
      }
      setTurns((all) => all.map((turn) => turn.key === key && turn.web
        ? { ...turn, web: { ...turn.web, state: result } } : turn));
    } catch {
      if (lifetime.current === generation) setTurns((all) => all.map((turn) => turn.key === key && turn.web
        ? { ...turn, web: { ...turn.web, state: { phase: "invalid", message: "The web search did not complete. Your question was not answered." } } } : turn));
    } finally {
      requestInFlight.current = false;
      if (lifetime.current === generation) setSending(false);
    }
  }

  async function attach(file: File): Promise<AttachOutcome> {
    const data = new FormData();
    data.set("file", file);
    data.set("name", file.name);
    if (matterId) data.set("matter_id", matterId);
    const result = await vaultUploadAction({ phase: "idle" }, data);
    if (result.phase === "uploaded") return { ok: true, id: result.documentId, state: result.state, href: `/app/document-check?doc=${encodeURIComponent(result.documentId)}` };
    return { ok: false, message: result.phase === "invalid" ? result.message : result.phase === "refused" ? result.detail : "Upload interrupted. Remove the file and try again." };
  }

  async function retrySources() {
    // A busy source service should not receive a burst of duplicate catalogue reads from
    // repeated clicks. Keep the draft and current source choice in place while retrying.
    if (sourceRefreshInFlight.current) return;
    const generation = lifetime.current;
    sourceRefreshInFlight.current = true;
    setRefreshingSources(true);
    try {
      const refreshed = await loadComposerContext();
      if (lifetime.current === generation) setContext(refreshed);
    } catch {
      // Keep the explicit failed state. The user can retry again without losing the draft.
    } finally {
      sourceRefreshInFlight.current = false;
      if (lifetime.current === generation) setRefreshingSources(false);
    }
  }

  const empty = turns.length === 0;
  const input = <PromptBox onSubmit={(text, selectedTool, ids, webMode, webConsent, documents) => {
    if (selectedTool === "web") void sendWeb(text, webMode, webConsent);
    else void send(text, selectedTool, ids, undefined, false, documents);
  }}
    carried={carried}
    composerRef={composerApi}
    onAttach={attach} checkDocument={documentReadinessAction} pending={pending || Boolean(uncertain)}
    canDraft={Boolean(latestCitedAnswer)}
    tool={tool} onToolChange={setTool} sources={{ bodies, integrations: context.sources.phase === "loaded" ? context.sources.integrations : [], failed: context.sources.phase !== "loaded", failureMessage: context.sources.phase === "failed" ? context.sources.message : undefined, refreshing: refreshingSources }}
    onRetrySources={retrySources}
    chosen={chosen} onToggleSource={(id) => storeSources(toggleSource(chosen, id, bodies))}
    matters={context.matters} matterId={matterId} onMatter={setMatterId} matterLocked={Boolean(conversationId) || pending || Boolean(uncertain)}
    findDocuments={lookupDocuments} asOf={asOf} onAsOf={pastDates ? setAsOf : undefined} className="w-full" />;

  return <div ref={workspaceRef} className="ask-workspace flex min-h-dvh min-w-0 flex-1">
    <div className="flex min-w-0 flex-1 flex-col">
      <header className="flex min-h-14 flex-wrap items-center justify-between gap-1 border-b border-line px-5 py-2 md:px-8">
        <div className="min-w-0 basis-full min-[480px]:flex-1 min-[480px]:basis-auto">
          <p className="flex items-center gap-1.5 whitespace-nowrap text-caption text-fg-3"><Briefcase className="size-3.5" aria-hidden />{activeMatter?.name ?? (matterId ? "Filed matter" : "Unfiled workspace")}{conversationId && !incognito ? <span>· Saved</span> : null}{incognito ? <span className="ml-1.5 inline-flex items-center gap-1 rounded-[4px] bg-fg px-1.5 leading-4 text-ground"><Ghost className="size-3" aria-hidden />Incognito</span> : null}{demo ? <span title="Recorded examples in a synthetic workspace. No live legal research or client data." className="ml-1.5 rounded-[4px] border border-line-2 px-1.5 leading-4 text-fg-2">Demo<span className="sr-only">: recorded examples in a synthetic workspace. No live legal research or client data.</span></span> : null}</p>
          <ConversationTitle id={empty || incognito ? null : conversationId} fallback={empty ? "New conversation" : title === "New conversation" ? autoTitle(turns[0]?.question ?? title) : title} />
        </div>
        {empty ? <button type="button" onClick={() => setIncognito((v) => !v)} aria-pressed={incognito}
          aria-label={incognito ? "Turn off incognito chat" : "Start an incognito chat"}
          title={incognito ? "Incognito on: this chat is not kept in this browser's history" : "Incognito chat: not kept in this browser's history"}
          className={`grid size-8 place-items-center rounded-chip transition-colors duration-150 max-sm:size-11 ${incognito ? "bg-fg text-ground" : "text-fg-2 hover:bg-wash-2 hover:text-fg"}`}>
          <Ghost className="size-4" aria-hidden />
        </button> : null}
        <MatterHistoryMenu key={matterId ?? "unfiled"} matterId={matterId} initialHistory={initialHistory} />
        <Link href="/app/vault" className="flex min-h-8 items-center gap-1.5 rounded-chip px-2.5 text-ui text-fg-2 transition-colors duration-150 hover:bg-wash-2 hover:text-fg max-sm:min-h-11"><FileText className="size-4" aria-hidden /><span>Documents</span></Link>
        {!empty ? <Link href="/app" onClick={announceNewChat} className="flex min-h-8 items-center gap-1.5 rounded-chip border border-line-2 px-2.5 text-ui text-fg transition-colors duration-150 hover:bg-wash-2 max-sm:min-h-11"><Plus className="size-4" aria-hidden /><span>New</span></Link> : null}
      </header>
      {sharedPasscode ? <p role="note" className="border-b border-line bg-wash px-5 py-2 text-caption text-fg-2 md:px-8">Shared passcode · this session does not identify individual lawyers or enforce matter membership. Do not upload client-confidential files.</p> : null}
      {empty ? <div className="flex flex-1 flex-col items-center justify-center gap-7 px-4 pt-12 pb-[12vh]">
        {loadProblem ? <p role="status" className="max-w-[560px] rounded-card border border-line-2 bg-wash px-4 py-3 text-body text-fg-2">{loadProblem}</p> : null}
        <div className="c-greet"><Welcome /></div>
        {incognito ? <p className="c-fade -mt-3 inline-flex items-center gap-1.5 text-ui text-fg-2"><Ghost className="size-3.5" aria-hidden />Incognito chat · not kept in this browser&rsquo;s history. The service still records its audit trail.</p> : null}
        <div className="c-compose-in w-full max-w-[720px]" ref={composerRef} style={{ viewTransitionName: "c-composer" }}>{input}</div>
      </div> : <>
        <div className="flex-1 px-4 pt-9 pb-8 md:px-8"><div className="mx-auto flex w-full max-w-[680px] flex-col gap-12">
          {turns.map((turn) => <TurnView key={turn.key} turn={turn}
            retryDisabled={pending || Boolean(uncertain && uncertain.key !== turn.key)}
            onRetry={() => { void send(turn.question, turn.request?.tool ?? "research", turn.request?.fileIds ?? [], turn, turn.state?.phase === "answered" && turn.state.envelope.status === "FAILED"); }}
            onOpenSource={openSource} onDraft={turn.key === latestCitedAnswer ? () => { setTool("draft"); composerApi.current?.setText("Draft a research memo from the cited answer above."); composerRef.current?.querySelector("textarea")?.focus(); } : undefined}
            onResearchWeb={(question) => { setTool("web"); composerApi.current?.setText(question.slice(0, 800)); composerRef.current?.querySelector("textarea")?.focus(); }} />)}
          <div ref={endRef} />
        </div></div>
        <div className="sticky bottom-0 z-10 border-t border-line bg-ground px-4 pt-4 pb-4 md:px-8"><div className="mx-auto w-full max-w-[680px]" ref={composerRef} style={{ viewTransitionName: "c-composer" }}>{input}</div>
          <p role="status" className="mx-auto mt-2 max-w-[680px] text-center text-caption text-fg-3">{sending ? tool === "web" ? "Searching public sources…" : "Sending your request…" : uncertain ? "Recover the interrupted request above before sending another question, or start a new conversation." : queuedSignature ? "Your request is saved while work completes." : tool === "web" ? "Public reports are not verified law or court docket records." : "Answers may be incomplete. Review the cited passages before relying on them."}</p>
        </div>
      </>}
    </div>
    <SourcePanel source={source} docked={docked} onClose={() => setSource(null)} />
  </div>;
}
