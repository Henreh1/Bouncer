import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { logger } from "../utils/logger.js";

// We can point this at a volume in Docker. Otherwise it lives in your home
// directory so we don't end up with a database sat in the middle of the repo.
const dataDirectory = process.env.BOUNCER_DATA_DIR?.trim() || join(homedir(), ".bouncer");
const databasePath = join(dataDirectory, "bouncer.sqlite");

export function openDatabase(): DatabaseSync {
  mkdirSync(dataDirectory, { recursive: true });

  const database = new DatabaseSync(databasePath);

  database.exec("PRAGMA foreign_keys = ON;");

  logger.info("Database connection established.");
  logger.debug(`Database location: ${databasePath}`);

  return database;
}
