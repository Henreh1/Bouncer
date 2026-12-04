import type { DatabaseSync } from "node:sqlite";
import { PermissionFlagsBits, type BaseInteraction } from "discord.js";

import { getStaffRoles } from "../database/repositories/staff-roles.js";
import { resolveStaffRoles, type MatchedStaffRole } from "./access.js";

export function getInteractionStaffRoles(
  database: DatabaseSync | undefined,
  interaction: BaseInteraction,
): MatchedStaffRole[] {
  const { guildId, member } = interaction;

  if (!guildId || !member) return [];

  if (!database?.isOpen) {
    throw new Error("The database isn't open.");
  }

  // Sometimes Discord gives us the role IDs directly.
  const roleIds = Array.isArray(member.roles) ? member.roles : member.roles.cache.keys();
  const configured = getStaffRoles(database, guildId);

  return resolveStaffRoles(guildId, roleIds, configured);
}

export function hasSetupPermission(interaction: BaseInteraction): boolean {
  if (!interaction.guildId) return false;

  // Someone needs to be able to give Bouncer its first management role.
  if (interaction.guild?.ownerId === interaction.user.id) return true;

  return interaction.memberPermissions?.has(PermissionFlagsBits.Administrator) ?? false;
}
