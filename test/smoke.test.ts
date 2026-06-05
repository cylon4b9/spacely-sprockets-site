import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { greet } from "../src/index.js";

describe("greet", () => {
  it("returns a hello-world string for the given name", () => {
    assert.equal(greet("world"), "Hello from Sprocket, world.");
  });

  it("handles an empty name without throwing", () => {
    assert.equal(greet(""), "Hello from Sprocket, .");
  });
});
