import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { MessageFlags, PermissionFlagsBits, PermissionsBitField } from "discord.js";

import setup from "../src/commands/settings/setup.ts";
import { runMigrations } from "../src/database/migration.ts";
import { migrations } from "../src/database/migrations/index.ts";
import {
  getOrCreateServerSettings,
  getServerSettings,
} from "../src/database/repositories/server-settings.ts";
import { getStaffRoles } from "../src/database/repositories/staff-roles.ts";

const manager = "100000000000000001";
const mod = "100000000000000002";
const managed = "100000000000000003";

async function runMenu(t, actions, { adminOnSave = true, roleDeleted = false } = {}) {
  const database = new DatabaseSync(":memory:");
  t.after(() => database.close());

  database.exec("PRAGMA foreign_keys = ON");
  runMigrations(database, migrations);
  getOrCreateServerSettings(database, "server-a");

  const roles = new Map([
    [manager, { managed: false }],
    [mod, { managed: false }],
    [managed, { managed: true }],
  ]);

  const guild = {
    id: "server-a",
    ownerId: "owner",

    roles: {
      cache: roles,

      async fetch() {
        return roleDeleted ? new Map() : roles;
      },
    },
  };

  const replies = [];

  async function record(reply) {
    replies.push({ ...reply, panel: reply.components[0].toJSON() });
  }

  // Once we've run out of pretend clicks, pretend the five minutes are up.
  const collector = {
    endReason: "time",
    stop() {},

    async *[Symbol.asyncIterator]() {
      for (const [id, role] of actions) {
        const button = id === "save" || id === "cancel";

        yield [
          {
            guild,
            guildId: guild.id,
            user: { id: "admin" },

            memberPermissions: new PermissionsBitField(
              id === "save" && !adminOnSave ? [] : [PermissionFlagsBits.Administrator],
            ),

            customId: `setup:${id}`,
            values: role ? [role] : [],
            isButton: () => button,
            isRoleSelectMenu: () => !button,
            update: record,
            editReply: record,
            async deferUpdate() {},
          },
        ];
      }
    },
  };

  const interaction = {
    guild,
    guildId: guild.id,
    user: { id: "admin" },
    memberPermissions: new PermissionsBitField([PermissionFlagsBits.Administrator]),
    reply: record,
    editReply: record,

    async fetchReply() {
      return { createMessageComponentCollector: () => collector };
    },
  };

  await setup.execute(interaction, { getDatabase: () => database });

  return { database, replies, last: replies.at(-1) };
}

function assertNotSaved(database) {
  assert.equal(getServerSettings(database, "server-a").setupComplete, false);
  assert.equal(getStaffRoles(database, "server-a").size, 0);
}

function saveDisabled(reply) {
  const controls = reply.panel.components.flatMap((row) => row.components ?? []);

  return controls.find((control) => control.custom_id === "setup:save").disabled;
}

test("Setup is private and needs a Community Manager before we can save", async (t) => {
  const { replies } = await runMenu(t, [["manager", manager], ["manager"]]);

  assert.ok(replies[0].flags & MessageFlags.Ephemeral);

  assert.equal(saveDisabled(replies[0]), true);
  assert.equal(saveDisabled(replies[1]), false);
  assert.equal(saveDisabled(replies[2]), true);
});

test("Duplicate and managed roles disable the save button", async (t) => {
  const { replies } = await runMenu(t, [
    ["manager", manager],
    ["mod", manager],
    ["mod", managed],
    ["mod", mod],
  ]);

  assert.equal(saveDisabled(replies[2]), true);
  assert.equal(saveDisabled(replies[3]), true);
  assert.equal(saveDisabled(replies[4]), false);
});

test("Saving the menu assigns the selected roles without pinging them", async (t) => {
  const { database, last } = await runMenu(t, [["manager", manager], ["mod", mod], ["save"]]);

  const roles = getStaffRoles(database, "server-a");

  assert.equal(getServerSettings(database, "server-a").setupComplete, true);
  assert.equal(roles.get(manager).preset, "community_manager");
  assert.equal(roles.get(mod).preset, "moderator");

  assert.deepEqual(last.allowedMentions, { parse: [] });

  assert.match(last.panel.components[0].content, /staff roles have been saved/i);
});

test("Cancelling setup leaves the database alone", async (t) => {
  const { database, last } = await runMenu(t, [["manager", manager], ["cancel"]]);

  assertNotSaved(database);
  assert.match(last.panel.components[0].content, /cancelled/i);
});

test("Leaving the menu open doesn't save anything", async (t) => {
  const { database, last } = await runMenu(t, [["manager", manager]]);

  assertNotSaved(database);
  assert.match(last.panel.components[0].content, /timed out/i);
});

test("Losing Administrator before pressing save stops setup", async (t) => {
  const { database, last } = await runMenu(t, [["manager", manager], ["save"]], {
    adminOnSave: false,
  });

  assertNotSaved(database);
  assert.match(last.panel.components[0].content, /no longer have access/i);
});

test("We can't save a role that's been deleted since opening the menu", async (t) => {
  const { database, last } = await runMenu(t, [["manager", manager], ["save"]], {
    roleDeleted: true,
  });

  assertNotSaved(database);
  assert.match(last.panel.components[0].content, /unavailable/i);
});
