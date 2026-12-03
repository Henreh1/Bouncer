import { REST, Routes } from "discord.js";
import { requireEnv } from "../config/environment.js";
import { logger } from "../utils/logger.js";
import { loadCommands } from "../handlers/command-loader.js";

const token = requireEnv("DISCORD_TOKEN");
const clientId = requireEnv("DISCORD_CLIENT_ID");
const guildId = requireEnv("DISCORD_GUILD_ID");

const rest = new REST({ version: "10" }).setToken(token);

try {
  const commands = await loadCommands();

  if (commands.size === 0) {
    throw new Error("Couldn't find any commands to register.");
  }

  logger.info(`Registering ${commands.size} command(s) in guild ${guildId}...`);

  const route = Routes.applicationGuildCommands(clientId, guildId);

  // Register them individually so we don't accidentally wipe the lot.
  for (const command of commands.values()) {
    await rest.post(route, {
      body: command.data,
    });

    logger.info(`Registered /${command.data.name}`);
  }

  logger.info("Finished registering commands.");
} catch (error) {
  logger.error("Failed to register commands.", error);
  process.exitCode = 1;
}
