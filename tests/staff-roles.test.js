import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

import { runMigrations } from "../src/database/migration.ts";
import { migrations } from "../src/database/migrations/index.ts";
import { getOrCreateServerSettings } from "../src/database/repositories/server-settings.ts";
import {
  clearPermissionOverride,
  getStaffRoles,
  removeStaffRole,
  setPermissionOverride,
  setStaffRole,
} from "../src/database/repositories/staff-roles.ts";

function createDatabase(t) {
  const database = new DatabaseSync(":memory:");
  t.after(() => database.close());

  database.exec("PRAGMA foreign_keys = ON");
  runMigrations(database, migrations);
  getOrCreateServerSettings(database, "server-a");

  return database;
}

test("Changing a staff role's preset keeps its permission overrides", (t) => {
  const database = createDatabase(t);

  setStaffRole(database, "server-a", "role-a", "moderator");

  setPermissionOverride(database, "server-a", "role-a", "rules.send", false);

  setStaffRole(database, "server-a", "role-a", "senior_moderator");

  const role = database.prepare("SELECT preset FROM staff_roles").get();
  const override = database.prepare("SELECT allowed FROM staff_role_overrides").get();

  assert.equal(role.preset, "senior_moderator");
  assert.equal(override.allowed, 0);
});

test("Removing a staff role clears its overrides", (t) => {
  const database = createDatabase(t);

  setStaffRole(database, "server-a", "role-a", "moderator");

  setPermissionOverride(database, "server-a", "role-a", "rules.send", false);

  assert.equal(removeStaffRole(database, "server-a", "role-a"), true);
  assert.equal(database.prepare("SELECT 1 FROM staff_roles").get(), undefined);
  assert.equal(database.prepare("SELECT 1 FROM staff_role_overrides").get(), undefined);
  assert.equal(removeStaffRole(database, "server-a", "role-a"), false);
});

test("Removing a staff role leaves other roles and servers alone", (t) => {
  const database = createDatabase(t);
  getOrCreateServerSettings(database, "server-b");

  setStaffRole(database, "server-a", "role-a", "moderator");
  setStaffRole(database, "server-a", "role-b", "senior_moderator");
  setStaffRole(database, "server-b", "role-a", "moderator");

  removeStaffRole(database, "server-a", "role-a");

  const remaining = database
    .prepare("SELECT guild_id, role_id FROM staff_roles ORDER BY guild_id, role_id")
    .all();

  assert.deepEqual(
    remaining.map((row) => [row.guild_id, row.role_id]),
    [
      ["server-a", "role-b"],
      ["server-b", "role-a"],
    ],
  );
});

test("An override can be changed from allow to deny", (t) => {
  const database = createDatabase(t);
  setStaffRole(database, "server-a", "role-a", "moderator");

  const override = database.prepare("SELECT allowed FROM staff_role_overrides");

  setPermissionOverride(database, "server-a", "role-a", "rules.send", true);
  assert.equal(override.get().allowed, 1);

  setPermissionOverride(database, "server-a", "role-a", "rules.send", false);
  assert.equal(override.get().allowed, 0);
});

test("Resetting one permission leaves the others alone", (t) => {
  const database = createDatabase(t);
  setStaffRole(database, "server-a", "role-a", "moderator");

  setPermissionOverride(database, "server-a", "role-a", "rules.send", false);
  setPermissionOverride(database, "server-a", "role-a", "moderation.log", false);

  assert.equal(clearPermissionOverride(database, "server-a", "role-a", "rules.send"), true);
  assert.equal(clearPermissionOverride(database, "server-a", "role-a", "rules.send"), false);

  const remaining = database.prepare("SELECT permission FROM staff_role_overrides").all();

  assert.deepEqual(
    remaining.map((row) => row.permission),
    ["moderation.log"],
  );
});

test("Invalid overrides are rejected before they're saved", (t) => {
  const database = createDatabase(t);
  setStaffRole(database, "server-a", "role-a", "moderator");

  assert.throws(
    () => setPermissionOverride(database, "server-a", "role-a", "rules.sned", true),
    /Unknown permission/,
  );

  assert.throws(
    () => setPermissionOverride(database, "server-a", "role-a", "rules.send", "false"),
    TypeError,
  );

  assert.equal(database.prepare("SELECT 1 FROM staff_role_overrides").get(), undefined);
});

test("A server with no configured staff roles returns an empty map", (t) => {
  const database = createDatabase(t);

  assert.equal(getStaffRoles(database, "server-a").size, 0);
});

test("Staff roles are returned with and without overrides", (t) => {
  const database = createDatabase(t);

  setStaffRole(database, "server-a", "role-a", "moderator");
  setStaffRole(database, "server-a", "role-b", "senior_moderator");

  setPermissionOverride(database, "server-a", "role-a", "rules.send", false);
  setPermissionOverride(database, "server-a", "role-a", "moderation.log", true);

  const roles = getStaffRoles(database, "server-a");

  assert.equal(roles.size, 2);

  assert.deepEqual(roles.get("role-a"), {
    preset: "moderator",
    overrides: {
      "rules.send": false,
      "moderation.log": true,
    },
  });

  assert.deepEqual(roles.get("role-b"), {
    preset: "senior_moderator",
  });
});

test("Another server's roles and overrides stay out of the results", (t) => {
  const database = createDatabase(t);
  getOrCreateServerSettings(database, "server-b");

  setStaffRole(database, "server-a", "role-a", "moderator");
  setStaffRole(database, "server-b", "role-a", "senior_moderator");
  setStaffRole(database, "server-b", "role-b", "community_manager");

  setPermissionOverride(database, "server-b", "role-a", "moderation.ban", true);

  const roles = getStaffRoles(database, "server-a");

  assert.equal(roles.size, 1);
  assert.deepEqual(roles.get("role-a"), { preset: "moderator" });
});
