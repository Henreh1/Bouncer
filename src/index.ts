import { Client, Events, GatewayIntentBits } from "discord.js";
import { requireEnv } from "./config/environment.js";
import { logger } from "./utils/logger.js";
import { loadCommands } from "./handlers/command-loader.js";
import { handleCommand } from "./handlers/command-handler.js";

logger.info("Starting Bouncer...");

const token = requireEnv("DISCORD_TOKEN");

const commands = await loadCommands();

logger.info(`Loaded ${commands.size} command(s).`);

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

client.once(Events.ClientReady, (readyClient) => {
  logger.info(`Logged in as ${readyClient.user.tag}`);
  logger.info(`Connected to ${readyClient.guilds.cache.size} server(s).`);
  logger.info("Bouncer is bouncing!");
});

client.on(Events.InteractionCreate, (interaction) => {
  // We'll deal with buttons, modals and the rest of it later.
  if (!interaction.isChatInputCommand()) return;

  handleCommand(interaction, commands).catch((error: unknown) => {
    logger.error(`Couldn't handle /${interaction.commandName}.`, error);
  });
});

client.on(Events.Warn, (message) => {
  logger.warn(message);
});

client.on(Events.Error, (error) => {
  logger.error("Discord client error.", error);
});

try {
  logger.debug("Attempting to connect to Discord...");
  await client.login(token);
} catch (error) {
  logger.error("Failed to log in to Discord.", error);
  await client.destroy();
  process.exitCode = 1;
}
