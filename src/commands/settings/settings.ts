import { SlashCommandBuilder } from "discord.js";

import type { Command } from "../../types/command.js";
import { showSettingsMenu } from "../../ui/settings/menu.js";

export default {
  data: new SlashCommandBuilder()
    .setName("settings")
    .setDescription("View Bouncer's settings for this server.")
    .toJSON(),

  permission: "settings.manage",

  execute: showSettingsMenu,
} satisfies Command;
