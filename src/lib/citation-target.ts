import type { CitationGetOk, EnvelopeCitation } from "./gateway/types";

type Passage = Pick<EnvelopeCitation, "instrument" | "provision" | "source" | "sha256" | "quote">;

export interface CitationTarget {
  conversationId: string;
  messageId: string;
  citationId: string;
  expected: Passage;
  lawDate?: string;
}

/** Defend against an older gateway returning the first c1 in the thread. */
export function matchesTarget(target: CitationTarget, read: CitationGetOk): boolean {
  const { citation } = read;
  return read.message_id === target.messageId
    && citation.id === target.citationId
    && read.law_as_of?.date === target.lawDate
    && citation.instrument === target.expected.instrument
    && citation.provision === target.expected.provision
    && citation.source === target.expected.source
    && citation.sha256 === target.expected.sha256
    && citation.quote === target.expected.quote;
}
