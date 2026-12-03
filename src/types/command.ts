import type {
  ChatInputCommandInteraction,
  RESTPostAPIChatInputApplicationCommandsJSONBody,
} from "discord.js";
import type { Permission } from "../permissions/access.js";

// Every slash command needs to tell Discord what it is,
// and tell Bouncer what to do when someone uses it.
export interface Command {
  data: RESTPostAPIChatInputApplicationCommandsJSONBody;

  // If everyone can use it, explicitly set this to null.
  permission: Permission | null;

  execute(interaction: ChatInputCommandInteraction): Promise<void>;
}
