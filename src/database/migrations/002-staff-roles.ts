export default `
  CREATE TABLE staff_roles (
    guild_id TEXT NOT NULL,
    role_id TEXT NOT NULL,
    preset TEXT NOT NULL CHECK (preset IN ('moderator', 'senior_moderator', 'community_manager')),

    PRIMARY KEY (guild_id, role_id),
    FOREIGN KEY (guild_id) REFERENCES server_settings (guild_id) ON DELETE CASCADE
  ) STRICT;

  -- Only store permissions we've actually fiddled with.
  CREATE TABLE staff_role_overrides (
    guild_id TEXT NOT NULL,
    role_id TEXT NOT NULL,
    permission TEXT NOT NULL,
    allowed INTEGER NOT NULL CHECK (allowed IN (0, 1)),

    PRIMARY KEY (guild_id, role_id, permission),
    FOREIGN KEY (guild_id, role_id) REFERENCES staff_roles (guild_id, role_id) ON DELETE CASCADE
  ) STRICT;
`;
