import { ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder } from "discord.js";

import type { StaffPreset, StaffRole } from "../../permissions/access.js";
import { panel, text } from "../panels.js";
import { presetNames } from "../permissions-panel.js";

const presetOrder: readonly StaffPreset[] = ["community_manager", "senior_moderator", "moderator"];

// Discord gets a bit upset if we give a dropdown more than 25 options.
const rolesPerPage = 25;

export function buildStaffPage(
  configured: ReadonlyMap<string, StaffRole>,
  available: ReadonlyMap<string, { name: string }>,
  expiresAt: number,
  requestedPage = 0,
) {
  const roles = [...configured.entries()].sort(
    ([, a], [, b]) => presetOrder.indexOf(a.preset) - presetOrder.indexOf(b.preset),
  );

  const pageCount = Math.max(1, Math.ceil(roles.length / rolesPerPage));
  const page = Math.max(0, Math.min(requestedPage, pageCount - 1));
  const visible = roles.slice(page * rolesPerPage, (page + 1) * rolesPerPage);

  const result = panel("menu", "## 🪩 Manage staff").addTextDisplayComponents(
    text("These are the Discord roles you've configured with Bouncer."),
  );

  for (const preset of presetOrder) {
    const matching = visible
      .filter(([, role]) => role.preset === preset)
      .map(([id]) => {
        // Someone might have deleted the role since we last saw it.
        if (!available.has(id)) {
          return `⚠️ Couldn't find this role (\`${id}\`)`;
        }

        return `<@&${id}>`;
      });

    if (matching.length === 0) continue;

    result.addTextDisplayComponents(text(`**${presetNames[preset]}**\n${matching.join("\n")}`));
  }

  if (visible.length === 0) {
    result.addTextDisplayComponents(text("There aren't any staff roles configured yet."));
  } else {
    const selector = new StringSelectMenuBuilder()
      .setCustomId(`settings:staff:select:${page}`)
      .setPlaceholder("Select a staff role");

    for (const [id, role] of visible) {
      const discordRole = available.get(id);

      selector.addOptions({
        label: discordRole?.name ?? `Missing role (${id})`,
        description: presetNames[role.preset],
        value: id,
      });
    }

    result
      .addTextDisplayComponents(text("Select a role below to view its permissions."))
      .addActionRowComponents(
        new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(selector),
      );
  }

  if (pageCount > 1) {
    const pages = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`settings:staff:page:${Math.max(0, page - 1)}`)
        .setLabel("Previous")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(page === 0),

      new ButtonBuilder()
        .setCustomId(`settings:staff:page:${Math.min(pageCount - 1, page + 1)}`)
        .setLabel("Next")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(page === pageCount - 1),
    );

    result
      .addTextDisplayComponents(text(`-# Page ${page + 1} of ${pageCount}`))
      .addActionRowComponents(pages);
  }

  const navigation = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId("settings:home")
      .setLabel("Back")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId("settings:close")
      .setLabel("Close")
      .setStyle(ButtonStyle.Secondary),
  );

  return result
    .addTextDisplayComponents(text(`-# This menu closes <t:${Math.floor(expiresAt / 1000)}:R>.`))
    .addActionRowComponents(navigation);
}
