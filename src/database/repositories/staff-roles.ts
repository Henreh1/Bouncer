import type { DatabaseSync } from "node:sqlite";
import {
  isPermission,
  isStaffPreset,
  type Permission,
  type StaffPreset,
  type StaffRole,
} from "../../permissions/access.js";

export function getStaffRoles(
  database: DatabaseSync,
  guildId: string,
): ReadonlyMap<string, StaffRole> {
  // We'd still quite like to know about roles nobody's fiddled with.
  const rows = database
    .prepare(
      `
      SELECT r.role_id, r.preset, o.permission, o.allowed
      FROM staff_roles AS r
      LEFT JOIN staff_role_overrides AS o
        ON o.guild_id = r.guild_id AND o.role_id = r.role_id
      WHERE r.guild_id = ?
      `,
    )
    .all(guildId);

  const roles = new Map<string, StaffRole>();

  for (const row of rows) {
    const { role_id: roleId, preset, permission, allowed } = row;

    if (typeof roleId !== "string" || !isStaffPreset(preset)) {
      throw new Error("Invalid staff role in the database.");
    }

    let role = roles.get(roleId);

    if (!role) {
      role = { preset };
      roles.set(roleId, role);
    }

    if (permission === null && allowed === null) continue;

    if (!isPermission(permission) || (allowed !== 0 && allowed !== 1)) {
      throw new Error("Invalid permission override in the database.");
    }

    role.overrides ??= {};
    role.overrides[permission] = allowed === 1;
  }

  return roles;
}

export function setStaffRole(
  database: DatabaseSync,
  guildId: string,
  roleId: string,
  preset: StaffPreset,
): void {
  // Deleting and recreating the role would bin all its permission overrides.
  database
    .prepare(
      `
      INSERT INTO staff_roles (guild_id, role_id, preset)
      VALUES (?, ?, ?)
      ON CONFLICT (guild_id, role_id) DO UPDATE SET preset = excluded.preset
      `,
    )
    .run(guildId, roleId, preset);
}

export function removeStaffRole(database: DatabaseSync, guildId: string, roleId: string): boolean {
  // SQLite sorts out the overrides for us.
  const result = database
    .prepare("DELETE FROM staff_roles WHERE guild_id = ? AND role_id = ?")
    .run(guildId, roleId);

  return result.changes > 0;
}

export function setPermissionOverride(
  database: DatabaseSync,
  guildId: string,
  roleId: string,
  permission: Permission,
  allowed: boolean,
): void {
  if (!isPermission(permission)) {
    throw new Error("Unknown permission.");
  }

  if (typeof allowed !== "boolean") {
    throw new TypeError("Expected a boolean for the permission override.");
  }

  database
    .prepare(
      `
      INSERT INTO staff_role_overrides (guild_id, role_id, permission, allowed)
      VALUES (?, ?, ?, ?)
      ON CONFLICT (guild_id, role_id, permission) DO UPDATE SET allowed = excluded.allowed
      `,
    )
    .run(guildId, roleId, permission, allowed ? 1 : 0);
}

export function clearPermissionOverride(
  database: DatabaseSync,
  guildId: string,
  roleId: string,
  permission: Permission,
): boolean {
  // Setting it to false would deny it. We want the preset to decide again.
  const result = database
    .prepare(
      `
      DELETE FROM staff_role_overrides
      WHERE guild_id = ? AND role_id = ? AND permission = ?
      `,
    )
    .run(guildId, roleId, permission);

  return result.changes > 0;
}
