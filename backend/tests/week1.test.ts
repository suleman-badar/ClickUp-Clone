import assert from "node:assert/strict";
import {
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from "../src/lib/auth";
import { ApiResponse } from "../src/lib/response";
import { canInviteRole, canRemoveMember } from "../src/middleware/rbac";

async function run() {
  process.env.JWT_SECRET = "test-secret-key-at-least-32-characters-long";

  // 1. Password hashing & verification
  const hash = await hashPassword("Sup3rS3cret!");
  assert.notEqual(hash, "Sup3rS3cret!");
  assert.equal(await verifyPassword("Sup3rS3cret!", hash), true);
  assert.equal(await verifyPassword("wrong-password", hash), false);

  // 2. JWT sign & verify
  const token = await signSessionToken({
    userId: "11111111-1111-4111-8111-111111111111",
    email: "owner@example.com",
  });
  const payload = await verifySessionToken(token);
  assert.deepEqual(payload, {
    userId: "11111111-1111-4111-8111-111111111111",
    email: "owner@example.com",
  });
  assert.equal(await verifySessionToken("invalid.jwt.token"), null);

  // 3. RBAC invite rules
  assert.equal(canInviteRole("OWNER", "ADMIN"), true);
  assert.equal(canInviteRole("OWNER", "MEMBER"), true);
  assert.equal(canInviteRole("OWNER", "VIEWER"), true);
  assert.equal(canInviteRole("OWNER", "OWNER"), false);
  assert.equal(canInviteRole("ADMIN", "ADMIN"), false);
  assert.equal(canInviteRole("ADMIN", "MEMBER"), true);
  assert.equal(canInviteRole("ADMIN", "VIEWER"), true);
  assert.equal(canInviteRole("MEMBER", "VIEWER"), false);
  assert.equal(canInviteRole("VIEWER", "VIEWER"), false);

  // 4. RBAC member removal rules
  assert.equal(canRemoveMember("OWNER", "ADMIN", false), true);
  assert.equal(canRemoveMember("OWNER", "OWNER", true), false);
  assert.equal(canRemoveMember("ADMIN", "ADMIN", false), false);
  assert.equal(canRemoveMember("ADMIN", "OWNER", false), false);
  assert.equal(canRemoveMember("ADMIN", "MEMBER", false), true);
  assert.equal(canRemoveMember("ADMIN", "VIEWER", false), true);
  assert.equal(canRemoveMember("MEMBER", "VIEWER", false), false);
  assert.equal(canRemoveMember("VIEWER", "MEMBER", false), false);

  // 5. Uniform ApiResponse shape
  const okRes = new ApiResponse(200, "Fetched", { id: "1" });
  assert.equal(okRes.success, true);
  assert.equal(okRes.statusCode, 200);
  assert.deepEqual(okRes.data, { id: "1" });

  const errRes = new ApiResponse(403, "Forbidden");
  assert.equal(errRes.success, false);
  assert.equal(errRes.statusCode, 403);
  assert.equal(errRes.data, undefined);

  console.log("All Week 1 Express Backend Auth & RBAC assertions passed!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
