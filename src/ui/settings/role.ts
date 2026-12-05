import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";

import { hasPermission, PERMISSIONS, type StaffRole } from "../../permissions/access.js";
import { panel, text } from "../panels.js";
import { permissionNames, presetNames } from "../permissions-panel.js";

function describePermissions(role: StaffRole) {
  return PERMISSIONS.map((permission) => {
    const allowed = hasPermission([role], permission);
    const icon = allowed ? "✅" : "❌";
    const label = permissionNames[permission];

    // False means someone deliberately said no.
    if (role.overrides?.[permission] === undefined) {
      return `${icon} ${label}`;
    }

    return `${icon} ${label} · **Manually ${allowed ? "allowed" : "denied"}**`;
  }).join("\n");
}

export function buildRolePage(
  roleId: string,
  configured: ReadonlyMap<string, StaffRole>,
  available: ReadonlyMap<string, { name: string }>,
  expiresAt: number,
  page = 0,
) {
  const role = configured.get(roleId);
  const exists = available.has(roleId);

  const navigation = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`settings:staff:page:${page}`)
      .setLabel("Back")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId("settings:close")
      .setLabel("Close")
      .setStyle(ButtonStyle.Secondary),
  );

  const result = panel(role && exists ? "menu" : "warning", "## 🪩 Manage staff");

  if (!role) {
    result.addTextDisplayComponents(text("This role is no longer configured with Bouncer."));
  } else {
    const name = exists
      ? `<@&${roleId}>`
      : `⚠️ Couldn't find this role in Discord (\`${roleId}\`).\nThese are its saved settings.`;

    result.addTextDisplayComponents(
      text(`**Discord role**\n${name}`),
      text(`**Position**\n${presetNames[role.preset]}`),
      text(`**Permissions for this role**\n${describePermissions(role)}`),
      text("-# Permissions without a manual change use the defaults for this position."),
    );
  }

  return result
    .addTextDisplayComponents(text(`-# This menu closes <t:${Math.floor(expiresAt / 1000)}:R>.`))
    .addActionRowComponents(navigation);
}
