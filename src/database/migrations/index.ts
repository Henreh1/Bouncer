import createServerSettings from "./001-server-settings.js";
import createStaffRoles from "./002-staff-roles.js";
import addServerSetup from "./003-server-setup.js";

// These run in order. Add new migrations to the bottom of the list.
// Please don't rearrange them or you'll give me a headache.
export const migrations: readonly string[] = [
  createServerSettings,
  createStaffRoles,
  addServerSetup,
];
