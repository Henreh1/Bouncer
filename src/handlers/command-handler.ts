import { MessageFlags, type ChatInputCommandInteraction } from "discord.js";
import type { Command, CommandContext } from "../types/command.js";
import { logger } from "../utils/logger.js";
import { hasPermission, type StaffRole } from "../permissions/access.js";
import { hasSetupPermission } from "../permissions/interaction.js";

function canRunCommand(
  interaction: ChatInputCommandInteraction,
  permission: Command["permission"],
  getRoles: () => readonly StaffRole[],
): boolean {
  if (permission === "public") return true;

  // We'd be here a while if you needed a staff role to set up the staff roles.
  if (permission === "setup") return hasSetupPermission(interaction);

  const roles = getRoles();

  if (permission === "staff") return roles.length > 0;

  return hasPermission(roles, permission);
}

export async function handleCommand(
  interaction: ChatInputCommandInteraction,
  commands: ReadonlyMap<string, Command>,
  context: CommandContext,
): Promise<void> {
  const name = interaction.commandName;
  const command = commands.get(name);

  // Discord might still have an old command registered.
  if (!command) {
    logger.warn(`Received an unknown command: /${name}`);

    await interaction.reply({
      content: "That command is currently unavailable.",
      flags: MessageFlags.Ephemeral,
    });

    return;
  }

  try {
    // Only bother looking up staff roles if the command actually needs them.
    if (!canRunCommand(interaction, command.permission, () => context.getStaffRoles())) {
      await interaction.reply({
        content: "You don't have permission to use this command.",
        flags: MessageFlags.Ephemeral,
      });

      return;
    }

    logger.debug(`Executing /${name}`);

    await command.execute(interaction, context);
  } catch (error) {
    logger.error(`Failed to execute /${name}.`, error);

    const content = "Something went wrong whilst running that command.";

    // Discord gets a bit upset if we try to reply to the same interaction twice.
    if (interaction.replied) {
      await interaction.followUp({
        content,
        flags: MessageFlags.Ephemeral,
      });
    } else if (interaction.deferred) {
      await interaction.editReply({ content });
    } else {
      await interaction.reply({
        content,
        flags: MessageFlags.Ephemeral,
      });
    }
  }
}
