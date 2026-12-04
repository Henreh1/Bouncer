import type { DatabaseSync } from "node:sqlite";
import type { BaseInteraction } from "discord.js";

import { getStaffRoles } from "../database/repositories/staff-roles.js";
import { resolveStaffRoles, type StaffRole } from "./access.js";

export function getInteractionStaffRoles(
  database: DatabaseSync | undefined,
  interaction: BaseInteraction,
): StaffRole[] {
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
