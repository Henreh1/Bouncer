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

// Quite handy to know which Discord role actually gave someone access.
export interface MatchedStaffRole extends StaffRole {
  roleId: string;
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
): MatchedStaffRole[] {
  const roles: MatchedStaffRole[] = [];

  for (const roleId of memberRoleIds) {
    // Let's avoid accidentally making the entire server moderators.
    if (roleId === guildId) continue;

    const role = configuredRoles.get(roleId);
    if (role) roles.push({ ...role, roleId });
  }

  return roles;
}

// A Senior Bouncer might still have their regular Bouncer role.
export function getHighestStaffPreset(roles: readonly StaffRole[]): StaffPreset | null {
  let highest: StaffPreset | null = null;

  for (const role of roles) {
    if (highest === null || PRESET_RANK[role.preset] > PRESET_RANK[highest]) {
      highest = role.preset;
    }
  }

  return highest;
}

export function hasPermission(roles: readonly StaffRole[], permission: Permission): boolean {
  const highest = getHighestStaffPreset(roles);

  if (highest === null) return false;

  let allowed = false;

  for (const role of roles) {
    if (role.preset !== highest) continue;

    const override = role.overrides?.[permission];

    // If two roles at the same level disagree, play it safe.
    if (override === false) return false;

    if (override === true || PRESETS[role.preset].includes(permission)) {
      allowed = true;
    }
  }

  return allowed;
}
