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
