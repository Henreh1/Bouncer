import type { DatabaseSync } from "node:sqlite";

export interface ServerSettings {
  guildId: string;
  moderationForumId: string | null;
  setupComplete: boolean;
}

export function getServerSettings(
  database: DatabaseSync,
  guildId: string,
): ServerSettings | undefined {
  const row = database
    .prepare(
      `
      SELECT moderation_forum_id, setup_complete
      FROM server_settings
      WHERE guild_id = ?
    `,
    )
    .get(guildId);

  if (!row) return undefined;

  const forumId = row.moderation_forum_id;
  const setupComplete = row.setup_complete;

  if (forumId !== null && typeof forumId !== "string") {
    throw new Error("Invalid moderation forum ID in the database.");
  }

  if (setupComplete !== 0 && setupComplete !== 1) {
    throw new Error("Invalid setup status in the database.");
  }

  return {
    guildId,
    moderationForumId: forumId,
    setupComplete: setupComplete === 1,
  };
}

export function getOrCreateServerSettings(database: DatabaseSync, guildId: string): ServerSettings {
  // Would be a bit annoying if restarting Bouncer wiped everyone's settings.
  database
    .prepare("INSERT INTO server_settings (guild_id) VALUES (?) ON CONFLICT(guild_id) DO NOTHING")
    .run(guildId);

  const settings = getServerSettings(database, guildId);

  if (!settings) {
    throw new Error("Couldn't load the server settings.");
  }

  return settings;
}

export function setModerationForum(
  database: DatabaseSync,
  guildId: string,
  forumId: string | null,
): void {
  database
    .prepare(
      `
      INSERT INTO server_settings (guild_id, moderation_forum_id)
      VALUES (?, ?)
      ON CONFLICT(guild_id) DO UPDATE SET moderation_forum_id = excluded.moderation_forum_id
    `,
    )
    .run(guildId, forumId);
}
