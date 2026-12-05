import assert from "node:assert/strict";
import { test } from "node:test";
import { ComponentType } from "discord.js";

import { buildRolePage } from "../src/ui/settings/role.ts";
import { buildStaffPage } from "../src/ui/settings/staff.ts";

const expiresAt = 1_800_000_000_000;
const moderator = { preset: "moderator" };

function readPage(panel) {
  const parts = panel.toJSON().components;
  const controls = parts.flatMap((part) => part.components ?? []);

  return {
    text: parts.map((part) => part.content).join("\n"),
    dropdown: controls.find((item) => item.type === ComponentType.StringSelect),
    button: (label) => controls.find((item) => item.label === label),
  };
}

test("An empty staff list still lets you go back or close the menu", () => {
  const page = readPage(buildStaffPage(new Map(), new Map(), expiresAt));

  assert.match(page.text, /aren't any staff roles/);
  assert.equal(page.dropdown, undefined);
  assert.equal(page.button("Back").custom_id, "settings:home");
  assert.equal(page.button("Close").custom_id, "settings:close");
});

test("A missing Discord role keeps its saved settings", () => {
  const configured = new Map([["101", moderator]]);
  const available = new Map([["102", { name: "Moderators" }]]);

  const staff = readPage(buildStaffPage(configured, available, expiresAt));

  assert.match(staff.text, /Couldn't find this role/);
  assert.equal(staff.dropdown.options.length, 1);
  assert.equal(staff.dropdown.options[0].value, "101");

  const role = readPage(buildRolePage("101", configured, available, expiresAt));

  assert.match(role.text, /saved settings/);
  assert.match(role.text, /❌ Ban members/);
  assert.doesNotMatch(role.text, /<@&102>/);
});

test("Someone removed the role from Bouncer whilst we had the menu open", () => {
  const available = new Map([["101", { name: "Moderators" }]]);
  const role = readPage(buildRolePage("101", new Map(), available, expiresAt));

  assert.match(role.text, /no longer configured/);
  assert.doesNotMatch(role.text, /Ban members/);
  assert.equal(role.button("Back").custom_id, "settings:staff:page:0");
});

test("Only permissions we've fiddled with get a manual label", () => {
  const configured = new Map([
    [
      "101",
      {
        preset: "moderator",
        overrides: {
          "moderation.ban": true,
          "rules.send": false,
        },
      },
    ],
  ]);

  const available = new Map([["101", { name: "Moderators" }]]);
  const role = readPage(buildRolePage("101", configured, available, expiresAt));

  assert.match(role.text, /✅ Ban members.*Manually allowed/);
  assert.match(role.text, /❌ Send rule reminders.*Manually denied/);
  assert.match(role.text, /^✅ Record moderation actions$/m);
  assert.match(role.text, /^❌ Manage Bouncer's settings$/m);
});

test("The 26th role gets its own page and Back remembers where we were", () => {
  const configured = new Map();
  const available = new Map();

  for (let i = 1; i <= 26; i++) {
    configured.set(String(i), moderator);
    available.set(String(i), { name: `Role ${i}` });
  }

  const first = readPage(buildStaffPage(configured, available, expiresAt, 0));
  const second = readPage(buildStaffPage(configured, available, expiresAt, 1));

  assert.equal(first.dropdown.options.length, 25);
  assert.equal(second.dropdown.options.length, 1);

  assert.equal(first.button("Previous").disabled, true);
  assert.equal(first.button("Next").custom_id, "settings:staff:page:1");
  assert.equal(second.button("Previous").custom_id, "settings:staff:page:0");
  assert.equal(second.button("Next").disabled, true);

  assert.equal(second.dropdown.custom_id, "settings:staff:select:1");

  const options = [...first.dropdown.options, ...second.dropdown.options];

  assert.deepEqual(new Set(options.map((option) => option.value)), new Set(configured.keys()));

  const id = second.dropdown.options[0].value;
  const role = readPage(buildRolePage(id, configured, available, expiresAt, 1));

  assert.equal(role.button("Back").custom_id, "settings:staff:page:1");

  // Someone's been tidying up whilst we were on the second page.
  configured.delete(id);

  const back = readPage(buildStaffPage(configured, available, expiresAt, 1));

  assert.equal(back.dropdown.options.length, 25);
  assert.equal(back.button("Next"), undefined);
});
