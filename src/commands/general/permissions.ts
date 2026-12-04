import { MessageFlags, SlashCommandBuilder } from "discord.js";

import type { Command } from "../../types/command.js";
import { buildPermissionsPanel } from "../../ui/permissions-panel.js";

export default {
  data: new SlashCommandBuilder()
    .setName("permissions")
    .setDescription("Check which staff roles Bouncer recognises and what you're allowed to do.")
    .toJSON(),

  permission: "staff",

  async execute(interaction, context) {
    const roles = context.getStaffRoles();

    await interaction.reply({
      components: [buildPermissionsPanel(roles)],
      flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] },
    });
  },
} satisfies Command;
