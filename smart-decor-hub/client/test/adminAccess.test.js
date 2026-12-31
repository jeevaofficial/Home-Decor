import assert from "node:assert/strict";
import test from "node:test";
import { isAdminUser } from "../src/utils/isAdminUser.js";

test("admin access requires the exact admin role", () => {
  assert.equal(isAdminUser({ role: "admin" }), true);
  assert.equal(isAdminUser({ role: "user" }), false);
  assert.equal(isAdminUser({ role: "owner" }), false);
  assert.equal(isAdminUser(null), false);
});
