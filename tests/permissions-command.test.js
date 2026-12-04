import assert from "node:assert/strict";
import { test } from "node:test";
import { MessageFlags } from "discord.js";

import permissions from "../src/commands/general/permissions.ts";
import { handleCommand } from "../src/handlers/command-handler.ts";

const mod = { roleId: "101", preset: "moderator" };
const senior = { roleId: "102", preset: "senior_moderator" };
const manager = { roleId: "103", preset: "community_manager" };

// Let Bouncer do its usual checks. We'll pretend to be Discord.
async function runPermissions(roles) {
  const replies = [];
  const commands = new Map([[permissions.data.name, permissions]]);

  const interaction = {
    commandName: "permissions",
    guildId: "server-a",

    async reply(message) {
      replies.push(message);
    },
  };

  await handleCommand(interaction, commands, {
    getStaffRoles: () => roles,
  });

  assert.equal(replies.length, 1);

  return replies[0];
}

function sections(reply) {
  const panel = reply.components[0].toJSON();

  return panel.components.map((part) => part.content);
}

test("Permissions are private and don't ping the staff roles", async () => {
  const reply = await runPermissions([mod]);

  assert.ok(reply.flags & MessageFlags.Ephemeral);
  assert.ok(reply.flags & MessageFlags.IsComponentsV2);
  assert.deepEqual(reply.allowedMentions, { parse: [] });

  const content = sections(reply).join("\n");

  assert.match(content, /❌ Ban members/);
  assert.doesNotMatch(content, /Other staff roles/);
});

test("The role giving you access is listed separately from your other roles", async () => {
  const reply = await runPermissions([mod, manager, senior]);
  const parts = sections(reply);

  assert.ok(parts.includes("**Your permissions come from**\n<@&103>"));

  const other = parts.find((part) => part.includes("Other staff roles"));

  assert.match(other, /<@&101>/);
  assert.match(other, /<@&102>/);
  assert.doesNotMatch(other, /<@&103>/);
});

test("Giving a moderator permission to ban doesn't promote them", async () => {
  const reply = await runPermissions([
    {
      ...mod,
      overrides: { "moderation.ban": true },
    },
  ]);

  const content = sections(reply).join("\n");

  assert.ok(content.includes("recognises you as a **Moderator**"));
  assert.match(content, /✅ Ban members/);
  assert.doesNotMatch(content, /❌ Ban members/);
});

test("Both roles at the same level count, and an explicit denial wins", async () => {
  const otherSenior = {
    ...senior,
    roleId: "104",
    overrides: { "moderation.ban": false },
  };

  const reply = await runPermissions([senior, otherSenior]);
  const parts = sections(reply);

  const active = parts.find((part) => part.includes("Your permissions come from"));

  assert.match(active, /<@&102>/);
  assert.match(active, /<@&104>/);
  assert.match(parts.join("\n"), /❌ Ban members/);
});

test("Members without a staff role get a private refusal", async () => {
  const reply = await runPermissions([]);

  assert.ok(reply.flags & MessageFlags.Ephemeral);
  assert.match(reply.content, /don't have permission/);
  assert.equal(reply.components, undefined);
});
