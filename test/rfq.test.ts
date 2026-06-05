import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildLead, serializeLead, validateRfq } from "../src/rfq.js";

describe("validateRfq", () => {
  const valid = {
    name: "Jane Engineer",
    email: "jane@orbitalworks.com",
    organization: "Orbital Works",
    application: "Reaction wheel drivetrain",
    message: "Need 200 units to spacecraft tolerance.",
  };

  it("accepts a complete, well-formed submission", () => {
    const r = validateRfq(valid);
    assert.equal(r.ok, true);
    if (r.ok) assert.equal(r.value.email, "jane@orbitalworks.com");
  });

  it("trims surrounding whitespace on fields", () => {
    const r = validateRfq({ ...valid, name: "  Jane Engineer  " });
    assert.equal(r.ok, true);
    if (r.ok) assert.equal(r.value.name, "Jane Engineer");
  });

  it("treats organization and message as optional", () => {
    const r = validateRfq({ name: "A", email: "a@b.co", application: "test" });
    assert.equal(r.ok, true);
    if (r.ok) {
      assert.equal(r.value.organization, "");
      assert.equal(r.value.message, "");
    }
  });

  it("rejects a missing name", () => {
    const r = validateRfq({ ...valid, name: "   " });
    assert.equal(r.ok, false);
    if (!r.ok) assert.ok(r.errors.includes("name is required"));
  });

  it("rejects a malformed email", () => {
    const r = validateRfq({ ...valid, email: "not-an-email" });
    assert.equal(r.ok, false);
    if (!r.ok) assert.ok(r.errors.some((e) => e.includes("valid address")));
  });

  it("rejects a missing application", () => {
    const r = validateRfq({ ...valid, application: "" });
    assert.equal(r.ok, false);
    if (!r.ok) assert.ok(r.errors.includes("application is required"));
  });

  it("rejects an over-long message", () => {
    const r = validateRfq({ ...valid, message: "x".repeat(4001) });
    assert.equal(r.ok, false);
    if (!r.ok) assert.ok(r.errors.some((e) => e.includes("message")));
  });

  it("ignores unexpected/non-string fields without throwing", () => {
    const r = validateRfq({ ...valid, evil: { nested: true }, name: 42 as unknown });
    assert.equal(r.ok, false);
    if (!r.ok) assert.ok(r.errors.includes("name is required"));
  });
});

describe("buildLead / serializeLead", () => {
  it("builds a complete lead and serializes one JSON line", () => {
    const r = validateRfq({ name: "A", email: "a@b.co", application: "test" });
    assert.equal(r.ok, true);
    if (!r.ok) return;
    const lead = buildLead(r.value, "id-123", "2026-06-05T00:00:00.000Z");
    assert.equal(lead.id, "id-123");
    const line = serializeLead(lead);
    assert.ok(line.endsWith("\n"));
    assert.equal(JSON.parse(line.trim()).email, "a@b.co");
  });
});
