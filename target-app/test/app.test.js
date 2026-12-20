import test from "node:test";
import assert from "node:assert/strict";
import { renderReceipt, authenticateRequest, buildTrackingQuery } from "../src/server.js";

test("renderReceipt formats customer order", () => {
  const out = renderReceipt("Ameya", "ORD-42");
  assert.equal(out, "Order #ORD-42 confirmed for Ameya");
});

test("authenticateRequest verifies bearer token", () => {
  const user = authenticateRequest("Bearer demo-token", "super-secret");
  assert.equal(user.userId, "usr_101");
});

test("buildTrackingQuery serializes query params", () => {
  assert.equal(buildTrackingQuery({ page: "1" }), "page=1");
});
