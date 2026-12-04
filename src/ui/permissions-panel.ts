import {
  getHighestStaffPreset,
  hasPermission,
  PERMISSIONS,
  type MatchedStaffRole,
  type Permission,
  type StaffPreset,
} from "../permissions/access.js";

import { panel, text } from "./panels.js";

// I doubt anyone particularly wants to read "senior_moderator" in Discord.
export const presetNames: Record<StaffPreset, string> = {
  moderator: "Moderator",
  senior_moderator: "Senior Moderator",
  community_manager: "Community Manager",
};

export const permissionNames: Record<Permission, string> = {
  "rules.send": "Send rule reminders",
  "moderation.log": "Record moderation actions",
  "moderation.ban": "Ban members",
  "settings.manage": "Manage Bouncer's settings",
};

export function buildPermissionsPanel(roles: readonly MatchedStaffRole[]) {
  const highest = getHighestStaffPreset(roles);

  if (highest === null) {
    return panel("warning", "You don't have a staff role configured with Bouncer.");
  }

  // You can have several staff roles, but only the highest ones get a say.
  const activeRoles = roles
    .filter((role) => role.preset === highest)
    .map((role) => `<@&${role.roleId}>`)
    .join("\n");

  const otherRoles = roles
    .filter((role) => role.preset !== highest)
    .map((role) => `<@&${role.roleId}> · ${presetNames[role.preset]}`)
    .join("\n");

  const permissions = PERMISSIONS.map((permission) => {
    const icon = hasPermission(roles, permission) ? "✅" : "❌";

    return `${icon} ${permissionNames[permission]}`;
  }).join("\n");

  const result = panel("menu", "## 🪩 Your Bouncer permissions").addTextDisplayComponents(
    text(`Bouncer recognises you as a **${presetNames[highest]}**.`),
    text(`**Your permissions come from**\n${activeRoles}`),
  );

  if (otherRoles) {
    result.addTextDisplayComponents(text(`**Other staff roles you have**\n${otherRoles}`));
  }

  return result.addTextDisplayComponents(
    text(`**Your permissions**\n${permissions}`),
    text("-# These permissions only apply to Bouncer. Your Discord permissions may be different."),
  );
}
