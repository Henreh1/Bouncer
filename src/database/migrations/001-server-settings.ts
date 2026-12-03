export default `
  CREATE TABLE server_settings (
    guild_id TEXT PRIMARY KEY,
    moderation_forum_id TEXT
  ) STRICT;
`;
