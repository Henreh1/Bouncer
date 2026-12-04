import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { MessageFlags } from "discord.js";

import { runMigrations } from "../src/database/migration.ts";
import { migrations } from "../src/database/migrations/index.ts";
import { getOrCreateServerSettings } from "../src/database/repositories/server-settings.ts";
import { setPermissionOverride, setStaffRole } from "../src/database/repositories/staff-roles.ts";
import { handleCommand } from "../src/handlers/command-handler.ts";
import { getInteractionStaffRoles } from "../src/permissions/interaction.ts";
import { logger } from "../src/utils/logger.ts";
import ping from "../src/commands/general/ping.ts";

function createDatabase(t) {
  const database = new DatabaseSync(":memory:");
  t.after(() => database.close());

  runMigrations(database, migrations);
  getOrCreateServerSettings(database, "server-a");
  setStaffRole(database, "server-a", "role-a", "moderator");

  return database;
}

// Would rather not have to ban someone every time we run the tests.
async function runCommand(permission, getRoles = () => []) {
  const replies = [];
  let executions = 0;

  const interaction = {
    commandName: "example",
    async reply(message) {
      replies.push(message);
    },
  };

  const command = {
    permission,
    async execute() {
      executions++;
    },
  };

  const commands = new Map([["example", command]]);

  await handleCommand(interaction, commands, getRoles);

  return { executions, replies };
}

test("Public commands don't need to look up staff roles", async () => {
  const { executions, replies } = await runCommand("public", () => {
    throw new Error("Public commands should skip the lookup");
  });

  assert.equal(executions, 1);
  assert.equal(replies.length, 0);
});

test("Members without staff roles can't send rule reminders", async () => {
  const { executions, replies } = await runCommand("rules.send");

  assert.equal(executions, 0);
  assert.equal(replies.length, 1);
  assert.equal(replies[0].flags, MessageFlags.Ephemeral);
});

test("A regular Bouncer can't run a ban command by default", async () => {
  const { executions } = await runCommand("moderation.ban", () => [{ preset: "moderator" }]);

  assert.equal(executions, 0);
});

test("A Senior Bouncer can run a ban command even if they still have both roles", async () => {
  const { executions, replies } = await runCommand("moderation.ban", () => [
    { preset: "moderator" },
    { preset: "senior_moderator" },
  ]);

  assert.equal(executions, 1);
  assert.equal(replies.length, 0);
});

test("The handler respects permissions disabled for a role", async () => {
  const { executions } = await runCommand("moderation.ban", () => [
    { preset: "senior_moderator", overrides: { "moderation.ban": false } },
  ]);

  assert.equal(executions, 0);
});

test("A failed permission lookup stops the command and replies privately", async (t) => {
  const error = new Error("Test database unavailable");

  // We know it's going to fall over. No need to shout about it every time.
  const logError = t.mock.method(logger, "error", () => {});

  const { executions, replies } = await runCommand("rules.send", () => {
    throw error;
  });

  assert.equal(executions, 0);
  assert.equal(replies.length, 1);
  assert.equal(replies[0].flags, MessageFlags.Ephemeral);
  assert.doesNotMatch(replies[0].content, /Test database unavailable/);

  assert.equal(logError.mock.callCount(), 1);
  assert.equal(logError.mock.calls[0].arguments[1], error);
});

test("A cached member can use a command through their configured role", async (t) => {
  const database = createDatabase(t);

  const interaction = {
    guildId: "server-a",
    member: {
      roles: {
        cache: new Map([["role-a", {}]]),
      },
    },
  };

  const result = await runCommand("rules.send", () =>
    getInteractionStaffRoles(database, interaction),
  );

  assert.equal(result.executions, 1);
  assert.equal(result.replies.length, 0);
});

test("Changing an override affects the next command without restarting Bouncer", async (t) => {
  const database = createDatabase(t);

  const interaction = {
    guildId: "server-a",
    member: {
      roles: ["role-a"],
    },
  };

  const getRoles = () => getInteractionStaffRoles(database, interaction);

  const before = await runCommand("rules.send", getRoles);
  assert.equal(before.executions, 1);

  setPermissionOverride(database, "server-a", "role-a", "rules.send", false);

  const after = await runCommand("rules.send", getRoles);
  assert.equal(after.executions, 0);
  assert.equal(after.replies[0].flags, MessageFlags.Ephemeral);
});

test("Missing member details don't grant staff access", async (t) => {
  const database = createDatabase(t);

  const interaction = {
    guildId: "server-a",
    member: null,
  };

  const result = await runCommand("rules.send", () =>
    getInteractionStaffRoles(database, interaction),
  );

  assert.equal(result.executions, 0);
  assert.equal(result.replies[0].flags, MessageFlags.Ephemeral);
});

test("Ordinary members can't use /ping", async () => {
  const { executions, replies } = await runCommand(ping.permission);

  assert.equal(executions, 0);
  assert.equal(replies.length, 1);
  assert.equal(replies[0].flags, MessageFlags.Ephemeral);
});

test("Any configured staff role can use /ping", async () => {
  const { executions, replies } = await runCommand(ping.permission, () => [
    {
      preset: "moderator",
      overrides: {
        "rules.send": false,
        "moderation.log": false,
      },
    },
  ]);

  assert.equal(executions, 1);
  assert.equal(replies.length, 0);
});
