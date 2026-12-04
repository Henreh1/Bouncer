import type { DatabaseSync } from "node:sqlite";
import type {
  ChatInputCommandInteraction,
  RESTPostAPIChatInputApplicationCommandsJSONBody,
} from "discord.js";
import type { MatchedStaffRole, Permission } from "../permissions/access.js";

// Bits and bobs our commands might need whilst they're running.
export interface CommandContext {
  getDatabase(): DatabaseSync;
  getStaffRoles(): readonly MatchedStaffRole[];
}

// Every slash command needs to tell Discord what it is,
// and tell Bouncer what to do when someone uses it.
export interface Command {
  data: RESTPostAPIChatInputApplicationCommandsJSONBody;

  // We might give the community some toys eventually.
  permission: "public" | "staff" | "setup" | Permission;

  execute(interaction: ChatInputCommandInteraction, context: CommandContext): Promise<void>;
}
