import { z } from "zod";

const roles = [
  "",
  "advocate",
  "corporate-lawyer",
  "in-house-counsel",
  "company-secretary",
  "practising-company-secretary",
  "chartered-accountant",
  "cost-accountant",
  "founder-operator",
  "other",
  "prefer-not-to-say",
] as const;
const common = {
  requestId: z.uuid(),
  email: z.string().trim().max(254).pipe(z.email()),
  name: z.string().trim().max(100).default(""),
  organisation: z.string().trim().max(160).default(""),
  role: z.enum(roles).default(""),
  requestConsent: z.literal(true),
  productUpdatesConsent: z.boolean().default(false),
  website: z.literal(""),
  noticeVersion: z.string().min(1).max(100),
  consentVersion: z.string().min(1).max(100),
};
export const requestSchema = z.discriminatedUnion("intent", [
  z.object({ ...common, intent: z.literal("waitlist") }).strip(),
  z
    .object({
      ...common,
      intent: z.literal("pilot"),
      workflow: z.string().trim().min(1).max(1200),
    })
    .strip(),
]);
export type InterestRequest = z.infer<typeof requestSchema>;
