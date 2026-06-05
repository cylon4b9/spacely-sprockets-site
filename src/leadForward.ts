// RFQ lead -> transactional email payload. Pure and dependency-free so the
// forwarding rules are unit-testable in CI; the actual HTTP send lives in the
// serverless adapter (functions/_lib/email.ts), which is exercised at deploy
// time against the real provider, not in CI.
import type { RfqLead } from "./rfq.js";

export interface LeadEmail {
  subject: string;
  text: string;
}

/** Format a validated lead as a plain-text email for the RFQ inbox. */
export function formatLeadEmail(lead: RfqLead): LeadEmail {
  const subject =
    `RFQ — ${lead.application}` + (lead.organization ? ` — ${lead.organization}` : "");
  const text = [
    `New RFQ lead (${lead.id})`,
    `Received: ${lead.receivedAt}`,
    "",
    `Name:         ${lead.name}`,
    `Email:        ${lead.email}`,
    `Organization: ${lead.organization || "—"}`,
    `Application:  ${lead.application}`,
    "",
    "Details:",
    lead.message || "(none provided)",
    "",
  ].join("\n");
  return { subject, text };
}
