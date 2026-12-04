export const PERMISSIONS = [
  "rules.send",
  "moderation.log",
  "moderation.ban",
  "settings.manage",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export function isPermission(value: unknown): value is Permission {
  return PERMISSIONS.some((permission) => permission === value);
}

export type StaffPreset = "moderator" | "senior_moderator" | "community_manager";

export interface StaffRole {
  preset: StaffPreset;
  overrides?: Partial<Record<Permission, boolean>>;
}

const PRESETS: Record<StaffPreset, readonly Permission[]> = {
  moderator: ["rules.send", "moderation.log"],
  senior_moderator: ["rules.send", "moderation.log", "moderation.ban"],
  community_manager: ["rules.send", "moderation.log", "moderation.ban", "settings.manage"],
};

export function isStaffPreset(value: unknown): value is StaffPreset {
  return typeof value === "string" && Object.hasOwn(PRESETS, value);
}

const PRESET_RANK: Record<StaffPreset, number> = {
  moderator: 1,
  senior_moderator: 2,
  community_manager: 3,
};

export function resolveStaffRoles(
  guildId: string,
  memberRoleIds: Iterable<string>,
  configuredRoles: ReadonlyMap<string, StaffRole>,
): StaffRole[] {
  const roles: StaffRole[] = [];

  for (const roleId of memberRoleIds) {
    // Let's avoid accidentally making the entire server moderators.
    if (roleId === guildId) continue;

    const role = configuredRoles.get(roleId);
    if (role) roles.push(role);
  }

  return roles;
}

export function hasPermission(roles: readonly StaffRole[], permission: Permission): boolean {
  if (roles.length === 0) return false;

  // A Senior Bouncer might still have their regular Bouncer role.
  const highestRank = Math.max(...roles.map((role) => PRESET_RANK[role.preset]));

  let allowed = false;

  for (const role of roles) {
    if (PRESET_RANK[role.preset] !== highestRank) continue;

    const override = role.overrides?.[permission];

    // If two roles at the same level disagree, play it safe.
    if (override === false) return false;

    if (override === true || PRESETS[role.preset].includes(permission)) {
      allowed = true;
    }
  }

  return allowed;
}
