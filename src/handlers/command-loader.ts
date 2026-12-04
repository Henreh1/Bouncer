import { readdir } from "node:fs/promises";
import { extname, join } from "node:path";
import { pathToFileURL } from "node:url";
import type { Command } from "../types/command.js";
import { logger } from "../utils/logger.js";
import { isPermission } from "../permissions/access.js";

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

// Just because someone has put a file in the commands folder
// doesn't necessarily mean they've put a command in it.
function isCommand(value: unknown): value is Command {
  return (
    isObject(value) &&
    (value.permission === "public" ||
      value.permission === "staff" ||
      value.permission === "setup" ||
      isPermission(value.permission)) &&
    isObject(value.data) &&
    typeof value.data.name === "string" &&
    value.data.name.length > 0 &&
    typeof value.data.description === "string" &&
    typeof value.execute === "function"
  );
}

export async function loadCommands(): Promise<Map<string, Command>> {
  const commands = new Map<string, Command>();

  const commandsPath = join(import.meta.dirname, "../commands");

  // We're either running the TypeScript directly or the compiled JavaScript.
  const extension = extname(import.meta.filename);

  const files = await readdir(commandsPath, {
    recursive: true,
    withFileTypes: true,
  });

  for (const file of files) {
    if (!file.isFile()) continue;
    if (extname(file.name) !== extension) continue;
    if (file.name.endsWith(".d.ts")) continue;

    const filePath = join(file.parentPath, file.name);
    const loaded: unknown = await import(pathToFileURL(filePath).href);

    if (!isObject(loaded) || !isCommand(loaded.default)) {
      throw new Error(`Invalid command in ${filePath}`);
    }

    const command = loaded.default;
    const name = command.data.name;

    // Would be nice to know which of the two /ban commands we're running.
    if (commands.has(name)) {
      throw new Error(`Duplicate command /${name} found in ${filePath}`);
    }

    commands.set(name, command);

    logger.debug(`Loaded /${name} from ${file.name}`);
  }

  return commands;
}
