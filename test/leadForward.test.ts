import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildLead, validateRfq } from "../src/rfq.js";
import { formatLeadEmail } from "../src/leadForward.js";

function leadFrom(input: Record<string, unknown>) {
  const r = validateRfq(input);
  assert.equal(r.ok, true);
  if (!r.ok) throw new Error("unreachable");
  return buildLead(r.value, "id-123", "2026-06-05T00:00:00.000Z");
}

describe("formatLeadEmail", () => {
  it("puts application and organization in the subject", () => {
    const email = formatLeadEmail(
      leadFrom({
        name: "Jane Engineer",
        email: "jane@orbitalworks.com",
        organization: "Orbital Works",
        application: "Reaction wheel drivetrain",
        message: "Need 200 units.",
      }),
    );
    assert.equal(email.subject, "RFQ — Reaction wheel drivetrain — Orbital Works");
    assert.match(email.text, /jane@orbitalworks\.com/);
    assert.match(email.text, /Need 200 units\./);
    assert.match(email.text, /id-123/);
  });

  it("omits organization from the subject when absent", () => {
    const email = formatLeadEmail(
      leadFrom({ name: "A", email: "a@b.co", application: "Custom gear" }),
    );
    assert.equal(email.subject, "RFQ — Custom gear");
  });

  it("renders placeholders for empty optional fields", () => {
    const email = formatLeadEmail(
      leadFrom({ name: "A", email: "a@b.co", application: "Custom gear" }),
    );
    assert.match(email.text, /Organization: —/);
    assert.match(email.text, /\(none provided\)/);
  });
});
