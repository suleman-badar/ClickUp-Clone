import assert from "node:assert/strict";
import { canAccessProject, canManageProjects } from "../src/middleware/rbac";

function run() {
  // 1. Project management permissions (create / edit / delete / assign members)
  assert.equal(canManageProjects("OWNER"), true);
  assert.equal(canManageProjects("ADMIN"), true);
  assert.equal(canManageProjects("MEMBER"), false);
  assert.equal(canManageProjects("VIEWER"), false);

  // 2. Project visibility rules (ADR 18: Option A)
  assert.equal(canAccessProject("OWNER", false), true);
  assert.equal(canAccessProject("ADMIN", false), true);
  assert.equal(canAccessProject("MEMBER", false), true);
  assert.equal(canAccessProject("VIEWER", false), false);
  assert.equal(canAccessProject("VIEWER", true), true);

  console.log("All Project RBAC assertions passed!");
}

run();
