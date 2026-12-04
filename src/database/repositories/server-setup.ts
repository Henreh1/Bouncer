import type { DatabaseSync } from "node:sqlite";

import { getOrCreateServerSettings } from "./server-settings.js";
import { setStaffRole } from "./staff-roles.js";

export interface ServerSetup {
  communityManagerRoleId: string;
  seniorModeratorRoleId?: string;
  moderatorRoleId?: string;
}

function validateSetup(guildId: string, setup: ServerSetup): void {
  const roles = [setup.communityManagerRoleId];

  if (setup.seniorModeratorRoleId !== undefined) {
    roles.push(setup.seniorModeratorRoleId);
  }

  if (setup.moderatorRoleId !== undefined) {
    roles.push(setup.moderatorRoleId);
  }

  if (roles.some((roleId) => typeof roleId !== "string" || roleId.trim() === "")) {
    throw new Error("A valid role ID is required.");
  }

  // Giving everyone management permissions would be quite an interesting start.
  if (roles.includes(guildId)) {
    throw new Error("The @everyone role can't be used for server setup.");
  }

  if (new Set(roles).size !== roles.length) {
    throw new Error("Each staff preset needs a different Discord role.");
  }
}

export function completeServerSetup(
  database: DatabaseSync,
  guildId: string,
  setup: ServerSetup,
): "completed" | "already_complete" {
  validateSetup(guildId, setup);

  // Two people might have opened /setup before either of them pressed save.
  database.exec("BEGIN IMMEDIATE");

  try {
    const settings = getOrCreateServerSettings(database, guildId);

    if (settings.setupComplete) {
      database.exec("ROLLBACK");
      return "already_complete";
    }

    setStaffRole(database, guildId, setup.communityManagerRoleId, "community_manager");

    if (setup.seniorModeratorRoleId !== undefined) {
      setStaffRole(database, guildId, setup.seniorModeratorRoleId, "senior_moderator");
    }

    if (setup.moderatorRoleId !== undefined) {
      setStaffRole(database, guildId, setup.moderatorRoleId, "moderator");
    }

    database
      .prepare("UPDATE server_settings SET setup_complete = 1 WHERE guild_id = ?")
      .run(guildId);

    database.exec("COMMIT");

    return "completed";
  } catch (error) {
    // Let's avoid leaving someone with half a moderation team.
    if (database.isTransaction) {
      database.exec("ROLLBACK");
    }

    throw error;
  }
}
