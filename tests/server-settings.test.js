import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

import { runMigrations } from "../src/database/migration.ts";
import { migrations } from "../src/database/migrations/index.ts";
import {
  getOrCreateServerSettings,
  getServerSettings,
  setModerationForum,
} from "../src/database/repositories/server-settings.ts";

function createDatabase(t) {
  const database = new DatabaseSync(":memory:");
  t.after(() => database.close());
  runMigrations(database, migrations);
  return database;
}

test("A new server starts without a moderation forum and hasn't completed setup", (t) => {
  const database = createDatabase(t);
  const guildId = "123456789012345678";

  assert.equal(getServerSettings(database, guildId), undefined);

  assert.deepEqual(getOrCreateServerSettings(database, guildId), {
    guildId,
    moderationForumId: null,
    setupComplete: false,
  });
});

test("Bouncer remembers when a server has completed setup", (t) => {
  const database = createDatabase(t);
  const guildId = "123456789012345678";

  getOrCreateServerSettings(database, guildId);

  database.prepare("UPDATE server_settings SET setup_complete = 1 WHERE guild_id = ?").run(guildId);

  const settings = getServerSettings(database, guildId);

  assert.equal(settings.setupComplete, true);
});

test("Loading settings again keeps the selected moderation forum", (t) => {
  const database = createDatabase(t);
  const guildId = "123456789012345678";
  const forumId = "987654321098765432";

  setModerationForum(database, guildId, forumId);

  assert.equal(getOrCreateServerSettings(database, guildId).moderationForumId, forumId);
});

test("Changing and clearing a forum only affects the intended server", (t) => {
  const database = createDatabase(t);
  const first = "111111111111111111";
  const second = "222222222222222222";

  setModerationForum(database, first, "333333333333333333");
  setModerationForum(database, second, "444444444444444444");
  setModerationForum(database, first, "555555555555555555");

  assert.equal(getServerSettings(database, first).moderationForumId, "555555555555555555");

  setModerationForum(database, first, null);

  assert.equal(getServerSettings(database, first).moderationForumId, null);
  assert.equal(getServerSettings(database, second).moderationForumId, "444444444444444444");
});
