import { Client, Events, GatewayIntentBits } from "discord.js";
import { requireEnv } from "./config/environment.js";
import { logger } from "./utils/logger.js";

logger.info("Starting Bouncer...");

const token = requireEnv("DISCORD_TOKEN");

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

client.once(Events.ClientReady, (readyClient) => {
  logger.info(`Logged in as ${readyClient.user.tag}`);
  logger.info(`Connected to ${readyClient.guilds.cache.size} server(s).`);
  logger.info("Bouncer is bouncing!");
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
