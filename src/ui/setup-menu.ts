import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  type ContainerBuilder,
  MessageFlags,
  RoleSelectMenuBuilder,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  type Guild,
} from "discord.js";

import { panel, text } from "./panels.js";

import { completeServerSetup, type ServerSetup } from "../database/repositories/server-setup.js";
import { hasSetupPermission } from "../permissions/interaction.js";
import type { CommandContext } from "../types/command.js";
import { logger } from "../utils/logger.js";

function roleSelector(id: string, placeholder: string, selected?: string) {
  const menu = new RoleSelectMenuBuilder()
    .setCustomId(id)
    .setPlaceholder(placeholder)
    .setMinValues(0)
    .setMaxValues(1);

  if (selected) menu.setDefaultRoles(selected);

  return new ActionRowBuilder<RoleSelectMenuBuilder>().addComponents(menu);
}

function checkSelection(
  roles: Partial<ServerSetup>,
  guildId: string,
  available: ReadonlyMap<string, { managed: boolean }>,
): { problem: string } | { setup: ServerSetup } {
  const manager = roles.communityManagerRoleId;

  if (!manager) {
    return { problem: "Select a Community Manager role to get started." };
  }

  const selected = Object.values(roles).filter((id) => id !== undefined);

  if (new Set(selected).size !== selected.length) {
    return { problem: "Pick a different role for each position." };
  }

  for (const id of selected) {
    if (id === guildId) {
      return { problem: "You can't use the @everyone role." };
    }

    const role = available.get(id);

    if (!role) {
      return { problem: "One of those roles is unavailable. Please select it again." };
    }

    if (role.managed) {
      return { problem: "Please choose a role that isn't managed by Discord or an integration." };
    }
  }

  return {
    setup: {
      ...roles,
      communityManagerRoleId: manager,
    },
  };
}

function buildSetupMenu(roles: Partial<ServerSetup>, expiresAt: number, guild: Guild) {
  const selection = checkSelection(roles, guild.id, guild.roles.cache);

  const hint = "problem" in selection ? selection.problem : "Ready to save.";
  const buttons = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId("setup:save")
      .setLabel("Save settings")
      .setStyle(ButtonStyle.Success)
      .setDisabled("problem" in selection),

    new ButtonBuilder()
      .setCustomId("setup:cancel")
      .setLabel("Cancel")
      .setStyle(ButtonStyle.Secondary),
  );

  return panel("menu", "## 🪩 Bouncer setup")
    .addTextDisplayComponents(
      text(
        "Select the Discord roles your staff already use. We'll use these to work out who can do what with Bouncer.",
      ),
      text("This won't change anyone's Discord roles or permissions."),
      text(
        "**Community Manager · Required**\nFull access to Bouncer's settings and moderation tools.",
      ),
    )
    .addActionRowComponents(
      roleSelector("setup:manager", "Select a management role", roles.communityManagerRoleId),
    )
    .addTextDisplayComponents(
      text("**Senior Moderator · Optional**\nAccess to moderation tools, including bans."),
    )
    .addActionRowComponents(
      roleSelector("setup:senior", "Select a senior moderator role", roles.seniorModeratorRoleId),
    )
    .addTextDisplayComponents(
      text("**Moderator · Optional**\nCan send rule reminders and record moderation actions."),
    )
    .addActionRowComponents(
      roleSelector("setup:mod", "Select a moderator role", roles.moderatorRoleId),
    )
    .addTextDisplayComponents(
      text(`-# ${hint} This menu closes <t:${Math.floor(expiresAt / 1000)}:R>.`),
    )
    .addActionRowComponents(buttons);
}

async function saveSetup(
  action: ButtonInteraction,
  context: CommandContext,
  roles: Partial<ServerSetup>,
  expiresAt: number,
): Promise<ContainerBuilder> {
  const guild = action.guild;

  // Quite a lot can happen in five minutes.
  if (!guild || !hasSetupPermission(action)) {
    return panel("error", "You no longer have access to setup. Nothing was saved.");
  }

  const available = await guild.roles.fetch();
  const result = checkSelection(roles, guild.id, available);

  if ("problem" in result) {
    return panel("warning", result.problem + " Run `/setup` to try again.");
  }

  if (Date.now() >= expiresAt) {
    return panel("neutral", "Setup timed out. Run `/setup` to have another go.");
  }

  const setup = result.setup;

  const status = completeServerSetup(context.getDatabase(), guild.id, setup);

  if (status === "already_complete") {
    return panel(
      "warning",
      "Someone beat you to it! Bouncer is already set up. Your selections haven't been applied.",
    );
  }

  const mention = (id?: string) => (id ? `<@&${id}>` : "Not configured");

  const summary = [
    "## 🪩 Bouncer is bouncing!",
    "Your staff roles have been saved.",
    "",
    `**Community Manager** · ${mention(setup.communityManagerRoleId)}`,
    `**Senior Moderator** · ${mention(setup.seniorModeratorRoleId)}`,
    `**Moderator** · ${mention(setup.moderatorRoleId)}`,
  ].join("\n");

  return panel("success", summary);
}

export async function showSetupMenu(
  interaction: ChatInputCommandInteraction,
  context: CommandContext,
): Promise<void> {
  const guild = interaction.guild;

  if (!guild) {
    throw new Error("Couldn't load the server for setup.");
  }
  const roles: Partial<ServerSetup> = {};
  const expiresAt = Date.now() + 5 * 60_000;

  await interaction.reply({
    flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
    components: [buildSetupMenu(roles, expiresAt, guild)],
  });

  const message = await interaction.fetchReply();

  // Each person gets their own menu and their own five minutes of indecision.
  const collector = message.createMessageComponentCollector({
    time: Math.max(1, expiresAt - Date.now()),
    filter: (action) => action.user.id === interaction.user.id,
  });

  try {
    for await (const [action] of collector) {
      if (action.isButton() && action.customId === "setup:cancel") {
        await action.update({
          components: [panel("neutral", "Setup cancelled. Nothing was saved.")],
        });

        return;
      }

      if (action.isButton() && action.customId === "setup:save") {
        await action.deferUpdate();

        let summary: ContainerBuilder;

        try {
          summary = await saveSetup(action, context, roles, expiresAt);
        } catch (error) {
          logger.error("Couldn't finish server setup.", error);
          summary = panel("error", "I couldn't confirm setup. Run `/setup` again to check.");
        }

        await action.editReply({
          components: [summary],
          allowedMentions: { parse: [] },
        });

        return;
      }

      if (!action.isRoleSelectMenu()) continue;

      const roleId = action.values[0];

      switch (action.customId) {
        case "setup:manager":
          roles.communityManagerRoleId = roleId;
          break;

        case "setup:senior":
          roles.seniorModeratorRoleId = roleId;
          break;

        case "setup:mod":
          roles.moderatorRoleId = roleId;
          break;
      }

      await action.update({
        components: [buildSetupMenu(roles, expiresAt, guild)],
      });
    }

    if (collector.endReason === "time") {
      await interaction.editReply({
        components: [panel("neutral", "Setup timed out. Run `/setup` to have another go.")],
      });
    }
  } finally {
    collector.stop();
  }
}
