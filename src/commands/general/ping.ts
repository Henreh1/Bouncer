import { SlashCommandBuilder } from "discord.js";
import type { Command } from "../../types/command.js";

export default {
  data: new SlashCommandBuilder()
    .setName("ping")
    .setDescription("Check whether Bouncer is awake.")
    .toJSON(),

  permission: "staff",

  async execute(interaction) {
    await interaction.reply("Pong!");
  },
} satisfies Command;
