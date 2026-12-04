import { Client, Events, GatewayIntentBits } from "discord.js";
import { requireEnv } from "./config/environment.js";
import { logger } from "./utils/logger.js";
import { loadCommands } from "./handlers/command-loader.js";
import { handleCommand } from "./handlers/command-handler.js";
import type { DatabaseSync } from "node:sqlite";
import { openDatabase } from "./database/connection.js";
import { runMigrations } from "./database/migration.js";
import { migrations } from "./database/migrations/index.js";
import { getOrCreateServerSettings } from "./database/repositories/server-settings.js";
import { getInteractionStaffRoles } from "./permissions/interaction.js";

logger.info("Starting Bouncer...");

const token = requireEnv("DISCORD_TOKEN");
const guildId = requireEnv("DISCORD_GUILD_ID");

const commands = await loadCommands();

logger.info(`Loaded ${commands.size} command(s).`);

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

let database: DatabaseSync | undefined;
let shuttingDown = false;

client.once(Events.ClientReady, (readyClient) => {
  logger.info(`Logged in as ${readyClient.user.tag}`);
  logger.info(`Connected to ${readyClient.guilds.cache.size} server(s).`);
  logger.info("Bouncer is bouncing!");
});

client.on(Events.InteractionCreate, (interaction) => {
  // Bouncer only has one server to worry about.
  if (shuttingDown || interaction.guildId !== guildId) return;

  // We'll deal with buttons, modals and the rest of it later.
  if (!interaction.isChatInputCommand()) return;

  handleCommand(interaction, commands, {
    getDatabase() {
      if (!database?.isOpen) {
        throw new Error("The database isn't open.");
      }

      return database;
    },

    getStaffRoles() {
      return getInteractionStaffRoles(database, interaction);
    },
  }).catch((error: unknown) => {
    logger.error(`Couldn't handle /${interaction.commandName}.`, error);
  });
});

client.on(Events.Warn, (message) => {
  logger.warn(message);
});

client.on(Events.Error, (error) => {
  logger.error("Discord client error.", error);
});

async function shutdown(): Promise<void> {
  // In case someone gets a bit enthusiastic with Ctrl+C.
  if (shuttingDown) return;
  shuttingDown = true;

  logger.info("Shutting down Bouncer...");

  try {
    await client.destroy();
  } catch (error) {
    logger.error("Failed to disconnect from Discord.", error);
    process.exitCode = 1;
  }

  try {
    if (database?.isOpen) {
      database.close();
      logger.info("Database connection closed.");
    }
  } catch (error) {
    logger.error("Failed to close the database.", error);
    process.exitCode = 1;
  }
}

// Ctrl+C when developing, or Docker telling us it's time to go.
process.on("SIGINT", () => {
  void shutdown();
});

process.on("SIGTERM", () => {
  void shutdown();
});

try {
  // Database startup shenanigans.
  database = openDatabase();
  runMigrations(database, migrations);
  logger.info(`Database ready (version ${migrations.length}).`);

  const settings = getOrCreateServerSettings(database, guildId);

  logger.info("Server settings loaded.");

  if (!settings.moderationForumId) {
    logger.info("No moderation forum has been configured yet.");
  }

  logger.debug("Attempting to connect to Discord...");
  await client.login(token);
} catch (error) {
  logger.error("Failed to start Bouncer.", error);
  process.exitCode = 1;
  await shutdown();
}
