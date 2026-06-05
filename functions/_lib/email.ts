// Transactional email forwarding for RFQ leads.
//
// Boring + provider-thin: a single POST to Resend's HTTP API. Swapping
// providers means changing only this file (Postmark, SendGrid, SMTP-over-HTTP,
// etc. are all one fetch). Env-gated so the function degrades safely — if the
// key is absent the lead is still captured in KV and the caller is told.
import { formatLeadEmail } from "../../src/leadForward";
import type { RfqLead } from "../../src/rfq";

export interface MailEnv {
  /** Transactional email API key (Resend). */
  RESEND_API_KEY?: string;
  /** Inbox that receives forwarded leads, e.g. me@pkinney.dev. */
  LEAD_TO_EMAIL?: string;
  /** Verified sender on the email provider, e.g. rfq@spacelysprockets.com. */
  LEAD_FROM_EMAIL?: string;
}

export interface ForwardResult {
  forwarded: boolean;
  reason?: string;
}

/** Forward a captured lead to the RFQ inbox. Never throws — returns a result. */
export async function forwardLead(env: MailEnv, lead: RfqLead): Promise<ForwardResult> {
  if (!env.RESEND_API_KEY || !env.LEAD_TO_EMAIL || !env.LEAD_FROM_EMAIL) {
    return { forwarded: false, reason: "email env not configured" };
  }
  const { subject, text } = formatLeadEmail(lead);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.RESEND_API_KEY}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from: env.LEAD_FROM_EMAIL,
        to: [env.LEAD_TO_EMAIL],
        reply_to: lead.email, // CMO can reply straight to the prospect
        subject,
        text,
      }),
    });
    if (!res.ok) {
      return { forwarded: false, reason: `resend http ${res.status}` };
    }
    return { forwarded: true };
  } catch (err) {
    return { forwarded: false, reason: `resend error: ${String(err)}` };
  }
}
