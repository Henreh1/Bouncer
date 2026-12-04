import assert from "node:assert/strict";
import { test } from "node:test";
import { PermissionFlagsBits, PermissionsBitField } from "discord.js";

import { hasSetupPermission } from "../src/permissions/interaction.ts";

function createInteraction(permissions = []) {
  return {
    guildId: "server-a",
    guild: { ownerId: "owner" },
    user: { id: "someone" },
    memberPermissions: new PermissionsBitField(permissions),
  };
}

test("The server owner can set up Bouncer", () => {
  const interaction = createInteraction();
  interaction.user.id = "owner";

  assert.equal(hasSetupPermission(interaction), true);
});

test("An administrator can set up Bouncer on behalf of the server owner", () => {
  const interaction = createInteraction([PermissionFlagsBits.Administrator]);

  assert.equal(hasSetupPermission(interaction), true);
});

test("Being able to manage the server isn't enough to set up Bouncer", () => {
  const interaction = createInteraction([PermissionFlagsBits.ManageGuild]);

  assert.equal(hasSetupPermission(interaction), false);
});

test("Having moderation permissions doesn't let you set up Bouncer", () => {
  const interaction = createInteraction([
    PermissionFlagsBits.ManageMessages,
    PermissionFlagsBits.ModerateMembers,
    PermissionFlagsBits.KickMembers,
    PermissionFlagsBits.BanMembers,
  ]);

  assert.equal(hasSetupPermission(interaction), false);
});

test("Ordinary members can't set up Bouncer", () => {
  assert.equal(hasSetupPermission(createInteraction()), false);
});

test("Missing member permissions don't grant setup access", () => {
  const interaction = createInteraction();
  interaction.memberPermissions = null;

  assert.equal(hasSetupPermission(interaction), false);
});

test("You can't set up a server from Bouncer's DMs", () => {
  const interaction = createInteraction();
  interaction.guildId = null;
  interaction.guild = null;
  interaction.memberPermissions = null;

  assert.equal(hasSetupPermission(interaction), false);
});
