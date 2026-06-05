// RFQ (request-for-quote) lead handling — pure, dependency-free logic.
//
// Trust boundary: every field here arrives from the public internet via the
// contact form. Validate at the edge, trust nothing. These functions are pure
// so the server stays thin and the rules are unit-testable.

/** Raw, untrusted form payload as it arrives off the wire. */
export type RfqInput = Record<string, unknown>;

/** A validated, storable lead. */
export interface RfqLead {
  id: string;
  receivedAt: string;
  name: string;
  email: string;
  organization: string;
  application: string;
  message: string;
}

export interface ValidationOk {
  ok: true;
  value: Omit<RfqLead, "id" | "receivedAt">;
}
export interface ValidationErr {
  ok: false;
  errors: string[];
}
export type ValidationResult = ValidationOk | ValidationErr;

// Bounds keep a single submission from being used to flood the leads log.
const LIMITS = {
  name: 120,
  email: 254, // RFC 5321 max
  organization: 160,
  application: 160,
  message: 4000,
} as const;

// Deliberately permissive: one "@", a dot in the domain, no spaces. We are
// gating obvious garbage, not RFC-validating — the only real proof an address
// works is a reply, and over-strict regexes reject valid addresses.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function asString(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

/**
 * Validate and normalize an untrusted RFQ payload.
 * Required: name, email, application. Optional: organization, message.
 */
export function validateRfq(input: RfqInput): ValidationResult {
  const name = asString(input.name);
  const email = asString(input.email);
  const organization = asString(input.organization);
  const application = asString(input.application);
  const message = asString(input.message);

  const errors: string[] = [];

  if (!name) errors.push("name is required");
  else if (name.length > LIMITS.name) errors.push(`name must be <= ${LIMITS.name} characters`);

  if (!email) errors.push("email is required");
  else if (email.length > LIMITS.email) errors.push(`email must be <= ${LIMITS.email} characters`);
  else if (!EMAIL_RE.test(email)) errors.push("email must be a valid address");

  if (!application) errors.push("application is required");
  else if (application.length > LIMITS.application)
    errors.push(`application must be <= ${LIMITS.application} characters`);

  if (organization.length > LIMITS.organization)
    errors.push(`organization must be <= ${LIMITS.organization} characters`);

  if (message.length > LIMITS.message)
    errors.push(`message must be <= ${LIMITS.message} characters`);

  if (errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    value: { name, email, organization, application, message },
  };
}

/** Build a complete lead record from a validated payload. */
export function buildLead(
  value: Omit<RfqLead, "id" | "receivedAt">,
  id: string,
  receivedAt: string,
): RfqLead {
  return { id, receivedAt, ...value };
}

/** Serialize a lead as a single JSON-lines record (newline included). */
export function serializeLead(lead: RfqLead): string {
  return JSON.stringify(lead) + "\n";
}
