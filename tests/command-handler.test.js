import assert from "node:assert/strict";
import { test } from "node:test";
import { MessageFlags } from "discord.js";

import { handleCommand } from "../src/handlers/command-handler.ts";

// Would rather not have to ban someone every time we run the tests.
async function runCommand(permission, roles) {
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

  await handleCommand(interaction, commands, roles);

  return { executions, replies };
}

test("Anyone can use a public command", async () => {
  const { executions, replies } = await runCommand(null);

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
  const { executions } = await runCommand("moderation.ban", [{ preset: "moderator" }]);

  assert.equal(executions, 0);
});

test("A Senior Bouncer can run a ban command even if they still have both roles", async () => {
  const { executions, replies } = await runCommand("moderation.ban", [
    { preset: "moderator" },
    { preset: "senior_moderator" },
  ]);

  assert.equal(executions, 1);
  assert.equal(replies.length, 0);
});

test("The handler respects permissions disabled for a role", async () => {
  const { executions } = await runCommand("moderation.ban", [
    { preset: "senior_moderator", overrides: { "moderation.ban": false } },
  ]);

  assert.equal(executions, 0);
});
