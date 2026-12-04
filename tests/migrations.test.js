import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

import { runMigrations } from "../src/database/migration.ts";
import { migrations } from "../src/database/migrations/index.ts";

// I'd rather we didn't test database migrations on the actual database.
test("A new database receives all migrations", () => {
  const database = new DatabaseSync(":memory:");

  try {
    runMigrations(database, migrations);

    const result = database.prepare("PRAGMA user_version").get();

    assert.equal(result.user_version, migrations.length);
  } finally {
    database.close();
  }
});

test("Running migrations again doesn't lose existing server settings", () => {
  const database = new DatabaseSync(":memory:");

  try {
    runMigrations(database, migrations);

    const guildId = "123456789012345678";
    const forumId = "987654321098765432";

    database
      .prepare("INSERT INTO server_settings (guild_id, moderation_forum_id) VALUES (?, ?)")
      .run(guildId, forumId);

    // Simulate Bouncer starting up again.
    runMigrations(database, migrations);

    const settings = database
      .prepare("SELECT moderation_forum_id FROM server_settings WHERE guild_id = ?")
      .get(guildId);

    assert.equal(settings.moderation_forum_id, forumId);
  } finally {
    database.close();
  }
});

test("A failed migration rolls back the whole batch", () => {
  const database = new DatabaseSync(":memory:");

  try {
    runMigrations(database, migrations);

    // The first change should get undone when the second one falls over.
    const brokenMigrations = [
      ...migrations,
      "CREATE TABLE rollback_test (id INTEGER PRIMARY KEY);",
      "INSERT INTO missing_table (id) VALUES (1);",
    ];

    assert.throws(() => runMigrations(database, brokenMigrations), /no such table: missing_table/);

    const table = database
      .prepare("SELECT name FROM sqlite_schema WHERE name = 'rollback_test'")
      .get();

    assert.equal(table, undefined);
    assert.equal(database.prepare("PRAGMA user_version").get().user_version, migrations.length);
    assert.equal(database.isTransaction, false);
  } finally {
    database.close();
  }
});

test("Bouncer refuses to run against a newer database", () => {
  const database = new DatabaseSync(":memory:");

  try {
    const newerVersion = migrations.length + 1;
    database.exec(`PRAGMA user_version = ${newerVersion}`);

    assert.throws(() => runMigrations(database, migrations), /newer than this version/);
    assert.equal(database.prepare("PRAGMA user_version").get().user_version, newerVersion);
    assert.equal(database.isTransaction, false);
  } finally {
    database.close();
  }
});

test("Upgrading from version 1 keeps the moderation forum and adds staff roles", (t) => {
  const database = new DatabaseSync(":memory:");
  t.after(() => database.close());

  // Pretend we've already been running Bouncer for a bit.
  runMigrations(database, migrations.slice(0, 1));

  database.exec(`
    INSERT INTO server_settings (guild_id, moderation_forum_id)
    VALUES ('server-a', 'forum-a');
  `);

  runMigrations(database, migrations.slice(0, 2));

  const settings = database
    .prepare("SELECT moderation_forum_id FROM server_settings WHERE guild_id = ?")
    .get("server-a");

  assert.equal(settings.moderation_forum_id, "forum-a");
  assert.equal(database.prepare("PRAGMA user_version").get().user_version, 2);

  database.exec(`
    INSERT INTO staff_roles (guild_id, role_id, preset)
    VALUES ('server-a', 'role-a', 'moderator');

    INSERT INTO staff_role_overrides (guild_id, role_id, permission, allowed)
    VALUES ('server-a', 'role-a', 'rules.send', 0);
  `);
});

test("Removing a staff role only clears overrides for that role in that server", (t) => {
  const database = new DatabaseSync(":memory:");
  t.after(() => database.close());

  database.exec("PRAGMA foreign_keys = ON");
  runMigrations(database, migrations);

  // Reuse a fake role ID so we'll notice if we forget to check the server.
  database.exec(`
    INSERT INTO server_settings (guild_id) VALUES ('server-a'), ('server-b');

    INSERT INTO staff_roles (guild_id, role_id, preset) VALUES
      ('server-a', 'role-a', 'moderator'),
      ('server-a', 'role-b', 'moderator'),
      ('server-b', 'role-a', 'moderator');

    INSERT INTO staff_role_overrides (guild_id, role_id, permission, allowed) VALUES
      ('server-a', 'role-a', 'rules.send', 0),
      ('server-a', 'role-b', 'rules.send', 0),
      ('server-b', 'role-a', 'rules.send', 0);

    DELETE FROM staff_roles WHERE guild_id = 'server-a' AND role_id = 'role-a';
  `);

  const remaining = database
    .prepare("SELECT guild_id, role_id FROM staff_role_overrides ORDER BY guild_id, role_id")
    .all();

  assert.deepEqual(
    remaining.map((row) => [row.guild_id, row.role_id]),
    [
      ["server-a", "role-b"],
      ["server-b", "role-a"],
    ],
  );
});

test("New servers haven't completed setup by default", (t) => {
  const database = new DatabaseSync(":memory:");
  t.after(() => database.close());

  runMigrations(database, migrations);

  database.exec(`
    INSERT INTO server_settings (guild_id)
    VALUES ('server-a');
  `);

  const settings = database
    .prepare("SELECT setup_complete FROM server_settings WHERE guild_id = ?")
    .get("server-a");

  assert.equal(settings.setup_complete, 0);
});

test("Upgrading Bouncer only marks servers with existing staff roles as set up", (t) => {
  const database = new DatabaseSync(":memory:");
  t.after(() => database.close());

  // Pretend we've been running Bouncer since before /setup existed.
  runMigrations(database, migrations.slice(0, 2));

  database.exec(`
    INSERT INTO server_settings (guild_id)
    VALUES ('server-a'), ('server-b');

    INSERT INTO staff_roles (guild_id, role_id, preset)
    VALUES ('server-a', 'role-a', 'community_manager');
  `);

  runMigrations(database, migrations);

  const getSettings = database.prepare(
    "SELECT setup_complete FROM server_settings WHERE guild_id = ?",
  );

  assert.equal(getSettings.get("server-a").setup_complete, 1);
  assert.equal(getSettings.get("server-b").setup_complete, 0);
});

test("A server can't be slightly set up", (t) => {
  const database = new DatabaseSync(":memory:");
  t.after(() => database.close());

  runMigrations(database, migrations);

  const insert = database.prepare(
    "INSERT INTO server_settings (guild_id, setup_complete) VALUES (?, ?)",
  );

  assert.throws(() => insert.run("server-a", 2), /CHECK constraint failed/);
  assert.throws(() => insert.run("server-a", -1), /CHECK constraint failed/);
  assert.throws(() => insert.run("server-a", null), /NOT NULL constraint failed/);
});
