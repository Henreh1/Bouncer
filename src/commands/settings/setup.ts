import { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";

import { getServerSettings } from "../../database/repositories/server-settings.js";
import type { Command } from "../../types/command.js";
import { panel } from "../../ui/panels.js";
import { showSetupMenu } from "../../ui/setup-menu.js";

export default {
  data: new SlashCommandBuilder()
    .setName("setup")
    .setDescription("Set up Bouncer for this server.")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .toJSON(),

  permission: "setup",

  async execute(interaction, context) {
    if (!interaction.guildId) {
      await interaction.reply({
        components: [panel("error", "You'll need to run this command in a server.")],
        flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
      });

      return;
    }

    const settings = getServerSettings(context.getDatabase(), interaction.guildId);

    if (settings?.setupComplete) {
      await interaction.reply({
        components: [panel("warning", "Bouncer has already been set up for this server.")],
        flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
      });

      return;
    }

    await showSetupMenu(interaction, context);
  },
} satisfies Command;
