import {
  MessageFlags,
  type ChatInputCommandInteraction,
  type MessageComponentInteraction,
} from "discord.js";

import { getStaffRoles } from "../../database/repositories/staff-roles.js";
import { hasPermission } from "../../permissions/access.js";
import { getInteractionStaffRoles } from "../../permissions/interaction.js";
import type { CommandContext } from "../../types/command.js";
import { logger } from "../../utils/logger.js";
import { panel } from "../panels.js";
import { buildSettingsHome } from "./home.js";
import { buildRolePage } from "./role.js";
import { buildStaffPage } from "./staff.js";

type SettingsAction =
  | { type: "home" }
  | { type: "staff"; page: number }
  | { type: "role"; roleId: string; page: number }
  | { type: "close" };

export function getSettingsAction(action: MessageComponentInteraction): SettingsAction | null {
  const id = action.customId;

  if (action.isButton()) {
    if (id === "settings:home") return { type: "home" };
    if (id === "settings:staff") return { type: "staff", page: 0 };
    if (id === "settings:close") return { type: "close" };
  }

  const match = /^settings:staff:(page|select):(\d+)$/.exec(id);

  if (!match) return null;

  const page = Number(match[2]);

  if (!Number.isSafeInteger(page)) return null;

  if (action.isButton() && match[1] === "page") {
    return { type: "staff", page };
  }

  if (action.isStringSelectMenu() && match[1] === "select") {
    const roleId = action.values[0];

    if (!roleId) return null;

    return { type: "role", roleId, page };
  }

  return null;
}

const expired = () => ({
  view: panel("neutral", "Settings timed out. Run `/settings` to open them again."),
  closed: true,
});

export async function loadSettingsPage(
  action: MessageComponentInteraction,
  context: CommandContext,
  expiresAt: number,
) {
  const target = getSettingsAction(action);
  const guild = action.guild;

  if (!target || !guild) {
    return {
      view: panel("warning", "Please run `/settings` again."),
      closed: true,
    };
  }

  if (target.type === "close") {
    return {
      view: panel("neutral", "Settings closed."),
      closed: true,
    };
  }

  if (Date.now() >= expiresAt) return expired();

  const database = context.getDatabase();

  // Someone might have lost their staff role whilst the menu was open.
  const canManage = () =>
    hasPermission(getInteractionStaffRoles(database, action), "settings.manage");

  const denied = () => ({
    view: panel("warning", "You no longer have access to Bouncer's settings."),
    closed: true,
  });

  if (!canManage()) return denied();

  if (target.type === "home") {
    return {
      view: buildSettingsHome(expiresAt),
      closed: false,
    };
  }

  const available = await guild.roles.fetch();

  if (Date.now() >= expiresAt) return expired();
  if (!canManage()) return denied();

  const configured = getStaffRoles(database, guild.id);

  const view =
    target.type === "staff"
      ? buildStaffPage(configured, available, expiresAt, target.page)
      : buildRolePage(target.roleId, configured, available, expiresAt, target.page);

  return { view, closed: false };
}

export async function showSettingsMenu(
  interaction: ChatInputCommandInteraction,
  context: CommandContext,
): Promise<void> {
  const expiresAt = Date.now() + 5 * 60_000;

  await interaction.reply({
    flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
    components: [buildSettingsHome(expiresAt)],
    allowedMentions: { parse: [] },
  });

  const message = await interaction.fetchReply();

  // Discord still wants an answer if someone clicks whilst we're loading the last page.
  const acknowledgements = new WeakMap<MessageComponentInteraction, Promise<boolean>>();

  const collector = message.createMessageComponentCollector({
    time: Math.max(1, expiresAt - Date.now()),

    filter: (action) => {
      if (action.user.id !== interaction.user.id) return false;

      const acknowledged = action.deferUpdate().then(
        () => true,
        (error: unknown) => {
          logger.error("Couldn't acknowledge a settings interaction.", error);
          return false;
        },
      );

      acknowledgements.set(action, acknowledged);
      return true;
    },
  });

  try {
    for await (const [action] of collector) {
      // Let Discord know we've heard it before we go looking for roles.
      if (!(await acknowledgements.get(action))) continue;

      const { view, closed } = await loadSettingsPage(action, context, expiresAt);

      await interaction.editReply({
        components: [view],
        allowedMentions: { parse: [] },
      });

      if (closed) return;
    }

    if (collector.endReason === "time") {
      await interaction.editReply({
        components: [expired().view],
      });
    }
  } catch (error) {
    logger.error("Couldn't update the settings menu.", error);

    await interaction.editReply({
      components: [
        panel("error", "Something went wrong whilst loading your settings. Try `/settings` again."),
      ],
    });
  } finally {
    collector.stop();
  }
}
