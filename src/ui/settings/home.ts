import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";

import { panel, text } from "../panels.js";

// For all the bits I've yet to get round to writing.
function plannedButton(id: string, label: string) {
  return new ButtonBuilder()
    .setCustomId(id)
    .setLabel(label)
    .setStyle(ButtonStyle.Secondary)
    .setDisabled(true);
}

export function buildSettingsHome(expiresAt: number) {
  const firstRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId("settings:staff")
      .setLabel("Manage staff")
      .setStyle(ButtonStyle.Primary),

    plannedButton("settings:logs", "Moderation logs"),
  );

  const secondRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    plannedButton("settings:rules", "Server rules"),
    plannedButton("settings:general", "General settings"),
  );

  const navigation = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId("settings:close")
      .setLabel("Close")
      .setStyle(ButtonStyle.Secondary),
  );

  return panel("menu", "## 🪩 Bouncer settings")
    .addTextDisplayComponents(
      text("What would you like to have a look at?"),
      text(
        "**Manage staff**\nSee which Discord roles Bouncer recognises and what they're allowed to do.",
      ),
      text(
        "**Moderation logs**\nChoose where moderation actions are recorded and how they're organised.",
      ),
      text("**Server rules**\nManage the rules and reminders Bouncer can send."),
      text("**General settings**\nCommand prefixes and other bits and bobs."),
      text(
        "-# You can currently view staff settings. Editing and the greyed-out sections are still being worked on.",
      ),
    )
    .addActionRowComponents(firstRow, secondRow)
    .addTextDisplayComponents(text(`-# This menu closes <t:${Math.floor(expiresAt / 1000)}:R>.`))
    .addActionRowComponents(navigation);
}
