import type { DatabaseSync } from "node:sqlite";

export function runMigrations(database: DatabaseSync, migrations: readonly string[]): void {
  database.exec("BEGIN IMMEDIATE");

  try {
    const row = database.prepare("PRAGMA user_version").get();
    const version = row?.user_version;

    if (typeof version !== "number" || !Number.isInteger(version) || version < 0) {
      throw new Error("Couldn't read the database version.");
    }

    if (version > migrations.length) {
      throw new Error("This database is newer than this version of Bouncer.");
    }

    // Each entry is one version. Once it's been released, leave it alone.
    for (const sql of migrations.slice(version)) {
      database.exec(sql);
    }

    if (version < migrations.length) {
      database.exec(`PRAGMA user_version = ${migrations.length}`);
    }

    database.exec("COMMIT");
  } catch (error) {
    // Would rather not leave someone with half a database update.
    if (database.isTransaction) {
      database.exec("ROLLBACK");
    }

    throw error;
  }
}
