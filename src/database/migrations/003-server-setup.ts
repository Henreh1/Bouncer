export default `
  ALTER TABLE server_settings
  ADD COLUMN setup_complete INTEGER NOT NULL DEFAULT 0
    CHECK (setup_complete IN (0, 1));

  -- Would be a bit unfortunate if updating Bouncer let someone
  -- set up a server we'd already configured.
  UPDATE server_settings
  SET setup_complete = 1
  WHERE EXISTS (
    SELECT 1
    FROM staff_roles
    WHERE staff_roles.guild_id = server_settings.guild_id
  );
`;
