import type {
  ChatInputCommandInteraction,
  RESTPostAPIChatInputApplicationCommandsJSONBody,
} from "discord.js";
import type { Permission } from "../permissions/access.js";

// Every slash command needs to tell Discord what it is,
// and tell Bouncer what to do when someone uses it.
export interface Command {
  data: RESTPostAPIChatInputApplicationCommandsJSONBody;

  // We might give the community some toys eventually.
  permission: "public" | "staff" | Permission;

  execute(interaction: ChatInputCommandInteraction): Promise<void>;
}
