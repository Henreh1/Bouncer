import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

import { runMigrations } from "../src/database/migration.ts";
import { migrations } from "../src/database/migrations/index.ts";
import {
  getServerSettings,
  setModerationForum,
} from "../src/database/repositories/server-settings.ts";
import { completeServerSetup } from "../src/database/repositories/server-setup.ts";
import { getStaffRoles } from "../src/database/repositories/staff-roles.ts";

function createDatabase(t) {
  const database = new DatabaseSync(":memory:");
  t.after(() => database.close());

  database.exec("PRAGMA foreign_keys = ON");
  runMigrations(database, migrations);

  return database;
}

const setup = {
  communityManagerRoleId: "manager",
  seniorModeratorRoleId: "senior",
  moderatorRoleId: "mod",
};

test("Setup saves all three presets and keeps the existing moderation forum", (t) => {
  const database = createDatabase(t);
  setModerationForum(database, "server-a", "forum-a");

  assert.equal(completeServerSetup(database, "server-a", setup), "completed");

  const settings = getServerSettings(database, "server-a");
  assert.equal(settings.setupComplete, true);
  assert.equal(settings.moderationForumId, "forum-a");

  const roles = getStaffRoles(database, "server-a");
  assert.equal(roles.size, 3);
  assert.equal(roles.get("manager").preset, "community_manager");
  assert.equal(roles.get("senior").preset, "senior_moderator");
  assert.equal(roles.get("mod").preset, "moderator");
});

test("You can set up Bouncer with just a Community Manager", (t) => {
  const database = createDatabase(t);

  completeServerSetup(database, "server-a", {
    communityManagerRoleId: "manager",
  });

  const roles = getStaffRoles(database, "server-a");
  assert.equal(roles.size, 1);
  assert.equal(roles.get("manager").preset, "community_manager");
  assert.equal(getServerSettings(database, "server-a").setupComplete, true);
});

test("Pressing save again can't replace the original staff roles", (t) => {
  const database = createDatabase(t);
  completeServerSetup(database, "server-a", setup);

  const before = getStaffRoles(database, "server-a");

  const result = completeServerSetup(database, "server-a", {
    communityManagerRoleId: "mod",
    moderatorRoleId: "someone-else",
  });

  assert.equal(result, "already_complete");
  assert.deepEqual(getStaffRoles(database, "server-a"), before);
  assert.equal(database.isTransaction, false);
});

test("Setting up one server leaves the others alone", (t) => {
  const database = createDatabase(t);
  setModerationForum(database, "server-b", "forum-b");

  completeServerSetup(database, "server-a", setup);

  assert.equal(getServerSettings(database, "server-b").setupComplete, false);
  assert.equal(getStaffRoles(database, "server-b").size, 0);
});

test("The same role can't have two presets during setup", (t) => {
  const database = createDatabase(t);

  assert.throws(
    () => completeServerSetup(database, "server-a", { ...setup, moderatorRoleId: "senior" }),
    /different Discord role/,
  );

  assert.equal(getServerSettings(database, "server-a"), undefined);
});

test("We can't make the entire server staff", (t) => {
  const database = createDatabase(t);

  assert.throws(
    () => completeServerSetup(database, "server-a", { ...setup, moderatorRoleId: "server-a" }),
    /@everyone/,
  );

  assert.equal(getServerSettings(database, "server-a"), undefined);
});

test("Setup needs a Community Manager role", (t) => {
  const database = createDatabase(t);

  for (const communityManagerRoleId of [undefined, "", "   "]) {
    assert.throws(
      () => completeServerSetup(database, "server-a", { communityManagerRoleId }),
      /valid role ID/,
    );
  }

  assert.equal(getServerSettings(database, "server-a"), undefined);
});

test("If setup falls over halfway through we can have another go", (t) => {
  const database = createDatabase(t);
  setModerationForum(database, "server-a", "forum-a");

  // Let it save the first role, then ruin its day.
  database.exec(`
    CREATE TRIGGER fail_setup
    BEFORE INSERT ON staff_roles
    WHEN NEW.preset = 'senior_moderator'
    BEGIN
      SELECT RAISE(ABORT, 'Pretend the second role failed');
    END;
  `);

  assert.throws(
    () => completeServerSetup(database, "server-a", setup),
    /Pretend the second role failed/,
  );

  assert.equal(database.isTransaction, false);
  assert.equal(getStaffRoles(database, "server-a").size, 0);

  const settings = getServerSettings(database, "server-a");
  assert.equal(settings.setupComplete, false);
  assert.equal(settings.moderationForumId, "forum-a");

  database.exec("DROP TRIGGER fail_setup");

  assert.equal(completeServerSetup(database, "server-a", setup), "completed");
});
