import assert from "node:assert/strict";
import { test } from "node:test";

import {
  getHighestStaffPreset,
  hasPermission,
  resolveStaffRoles,
} from "../src/permissions/access.ts";

const moderator = { preset: "moderator" };
const senior = { preset: "senior_moderator" };
const manager = { preset: "community_manager" };

test("Members without a staff role don't have a staff preset", () => {
  assert.equal(getHighestStaffPreset([]), null);
});

test("A single staff role returns its configured preset", () => {
  assert.equal(getHighestStaffPreset([moderator]), "moderator");
});

test("The highest staff preset wins regardless of the order Discord gives us the roles", () => {
  assert.equal(getHighestStaffPreset([moderator, senior]), "senior_moderator");
  assert.equal(getHighestStaffPreset([senior, moderator]), "senior_moderator");
  assert.equal(getHighestStaffPreset([moderator, manager, senior]), "community_manager");
});

test("Permission overrides don't change someone's staff preset", () => {
  const spicyModerator = {
    ...moderator,
    overrides: { "moderation.ban": true },
  };

  assert.equal(getHighestStaffPreset([spicyModerator]), "moderator");
});

test("Members without a staff role can't send rule reminders", () => {
  assert.equal(hasPermission([], "rules.send"), false);
});

test("Bouncers can send reminders and log incidents, but can't ban by default", () => {
  assert.equal(hasPermission([moderator], "rules.send"), true);
  assert.equal(hasPermission([moderator], "moderation.log"), true);
  assert.equal(hasPermission([moderator], "moderation.ban"), false);
});

test("Keeping the Bouncer role doesn't take permissions away from a Senior Bouncer", () => {
  const junior = { ...moderator, overrides: { "moderation.ban": false } };

  assert.equal(hasPermission([junior, senior], "moderation.ban"), true);
  assert.equal(hasPermission([senior, junior], "moderation.ban"), true);
});

test("A lower role can't grant something the higher role denies", () => {
  const junior = { ...moderator, overrides: { "moderation.ban": true } };
  const restricted = { ...senior, overrides: { "moderation.ban": false } };

  assert.equal(hasPermission([junior, restricted], "moderation.ban"), false);
});

test("Only the highest preset contributes its defaults and overrides", () => {
  const junior = { ...moderator, overrides: { "settings.manage": true } };

  assert.equal(hasPermission([junior, senior], "settings.manage"), false);
  assert.equal(hasPermission([junior, senior, manager], "settings.manage"), true);
});

test("Removing an override restores the preset", () => {
  const overrides = { "moderation.ban": true };
  const role = { ...moderator, overrides };

  assert.equal(hasPermission([role], "moderation.ban"), true);

  delete overrides["moderation.ban"];

  assert.equal(hasPermission([role], "moderation.ban"), false);
});

test("An explicit denial wins between roles at the same level", () => {
  const allowed = { ...senior, overrides: { "moderation.ban": true } };
  const denied = { ...senior, overrides: { "moderation.ban": false } };

  assert.equal(hasPermission([allowed, denied], "moderation.ban"), false);
  assert.equal(hasPermission([denied, allowed], "moderation.ban"), false);
});

test("Members only get staff roles they actually hold", () => {
  const configured = new Map([
    ["role-a", moderator],
    ["role-b", manager],
  ]);

  const roles = resolveStaffRoles("server-a", ["role-a", "unrelated"], configured);

  assert.deepEqual(roles, [{ ...moderator, roleId: "role-a" }]);
  assert.equal(hasPermission(roles, "settings.manage"), false);
});

test("The everyone role never grants staff permissions", () => {
  const configured = new Map([["server-a", manager]]);

  const roles = resolveStaffRoles("server-a", ["server-a"], configured);

  assert.deepEqual(roles, []);
});

test("Matching multiple roles keeps their overrides and respects the highest preset", () => {
  const restrictedSenior = {
    ...senior,
    overrides: { "moderation.ban": false },
  };

  const configured = new Map([
    ["role-a", { ...moderator, overrides: { "moderation.ban": true } }],
    ["role-b", restrictedSenior],
  ]);

  const roles = resolveStaffRoles("server-a", ["role-a", "role-b"], configured);

  assert.equal(roles.length, 2);
  assert.equal(hasPermission(roles, "moderation.ban"), false);
});
