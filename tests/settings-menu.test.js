import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { ComponentType, MessageFlags } from "discord.js";

import settings from "../src/commands/settings/settings.ts";
import { runMigrations } from "../src/database/migration.ts";
import { migrations } from "../src/database/migrations/index.ts";
import { getOrCreateServerSettings } from "../src/database/repositories/server-settings.ts";
import { setStaffRole } from "../src/database/repositories/staff-roles.ts";
import { handleCommand } from "../src/handlers/command-handler.ts";
import { getInteractionStaffRoles } from "../src/permissions/interaction.ts";

const manager = "101";
const mod = "102";

async function runMenu(t, clicks = [], initialRoles = [manager]) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());

  runMigrations(db, migrations);
  getOrCreateServerSettings(db, "server-a");
  setStaffRole(db, "server-a", manager, "community_manager");
  setStaffRole(db, "server-a", mod, "moderator");

  const roles = new Map([
    [manager, { name: "Managers" }],
    [mod, { name: "Moderators" }],
    ["103", { name: "Regulars" }],
  ]);

  const guild = {
    id: "server-a",
    roles: {
      fetch: async () => roles,
    },
  };

  const replies = [];

  async function record(reply) {
    replies.push(reply);
  }

  // Saves us sitting here for five minutes every time we run the tests.
  const collector = {
    endReason: "time",
    stop() {},

    async *[Symbol.asyncIterator]() {
      for (const [
        customId,
        memberRoles = initialRoles,
        selectedRole,
        userId = "tester",
      ] of clicks) {
        // Would be rather impressive if we managed to click a button that isn't there.
        const control = controls(replies.at(-1)).find((item) => item.custom_id === customId);

        assert.ok(control, `Couldn't find ${customId} on the current page`);
        assert.ok(!control.disabled, `${customId} is disabled`);

        const dropdown = control.type === ComponentType.StringSelect;

        if (dropdown) {
          assert.ok(control.options.some((option) => option.value === selectedRole));
        }

        let acknowledged = false;

        const action = {
          customId,
          guild,
          guildId: guild.id,
          user: { id: userId },
          member: { roles: memberRoles },
          values: dropdown ? [selectedRole] : [],
          isButton: () => control.type === ComponentType.Button,
          isStringSelectMenu: () => dropdown,

          async deferUpdate() {
            acknowledged = true;
          },
        };

        const accepted = await this.filter(action);

        assert.equal(acknowledged, accepted);

        if (accepted) yield [action];
      }
    },
  };

  const interaction = {
    commandName: "settings",
    guild,
    guildId: guild.id,
    user: { id: "tester" },
    member: { roles: initialRoles },
    reply: record,
    editReply: record,

    fetchReply: async () => ({
      createMessageComponentCollector({ filter }) {
        collector.filter = filter;
        return collector;
      },
    }),
  };

  await handleCommand(interaction, new Map([[settings.data.name, settings]]), {
    getDatabase: () => db,
    getStaffRoles: () => getInteractionStaffRoles(db, interaction),
  });

  return replies;
}

function controls(reply) {
  return reply.components[0].toJSON().components.flatMap((part) => part.components ?? []);
}

function checkClosed(reply, expected) {
  const parts = reply.components[0].toJSON().components;

  assert.match(parts.map((part) => part.content).join("\n"), expected);
  assert.equal(
    parts.some((part) => part.type === ComponentType.ActionRow),
    false,
  );
}

test("Settings open privately and the controls disappear when the menu expires", async (t) => {
  const [opened, expired] = await runMenu(t);

  assert.ok(opened.flags & MessageFlags.Ephemeral);
  assert.ok(opened.flags & MessageFlags.IsComponentsV2);

  assert.ok(
    opened.components[0].toJSON().components.some((part) => part.type === ComponentType.ActionRow),
  );

  checkClosed(expired, /timed out/);
});

test("A regular moderator can't open settings by default", async (t) => {
  const [reply] = await runMenu(t, [], [mod]);

  assert.ok(reply.flags & MessageFlags.Ephemeral);
  assert.match(reply.content, /don't have permission/);
});

test("Losing management access closes an already open menu on the next click", async (t) => {
  const replies = await runMenu(t, [["settings:staff"], ["settings:home", [mod]]]);

  assert.equal(replies.length, 3);
  checkClosed(replies.at(-1), /no longer have access/);
});

test("Closing settings doesn't leave the buttons hanging about", async (t) => {
  const replies = await runMenu(t, [["settings:close"]]);

  assert.equal(replies.length, 2);
  checkClosed(replies.at(-1), /Settings closed/);
});

test("The staff dropdown only lists configured roles, with their Discord names", async (t) => {
  const [, staff] = await runMenu(t, [["settings:staff"], ["settings:close"]]);

  const selector = controls(staff).find((item) => item.type === ComponentType.StringSelect);

  assert.deepEqual(
    selector.options.map(({ label, value, description }) => [label, value, description]),
    [
      ["Managers", manager, "Community Manager"],
      ["Moderators", mod, "Moderator"],
    ],
  );
});

test("We can inspect a role, go back to the staff list and get home again", async (t) => {
  const [home, staff, role, backToStaff, backHome, closed] = await runMenu(t, [
    ["settings:staff"],
    ["settings:staff:select:0", [manager], mod],
    ["settings:staff:page:0"],
    ["settings:home"],
    ["settings:close"],
  ]);

  const content = role.components[0]
    .toJSON()
    .components.map((part) => part.content)
    .join("\n");

  assert.ok(content.includes(`<@&${mod}>`));
  assert.match(content, /❌ Ban members/);
  assert.deepEqual(role.allowedMentions, { parse: [] });

  assert.deepEqual(backToStaff.components[0].toJSON(), staff.components[0].toJSON());
  assert.deepEqual(backHome.components[0].toJSON(), home.components[0].toJSON());

  checkClosed(closed, /Settings closed/);
});

test("Another manager can't close my settings menu", async (t) => {
  const replies = await runMenu(t, [
    ["settings:close", [manager], undefined, "someone-else"],
    ["settings:staff"],
    ["settings:close"],
  ]);

  assert.equal(replies.length, 3);

  assert.ok(controls(replies[1]).some((item) => item.type === ComponentType.StringSelect));

  checkClosed(replies[2], /Settings closed/);
});
