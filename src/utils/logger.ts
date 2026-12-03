import { styleText } from "node:util";
import { debugEnabled } from "../config/environment.js";

const colours = {
  INFO: "green",
  WARN: "yellow",
  ERROR: "red",
  DEBUG: "cyan",
} as const;

type LogLevel = keyof typeof colours;

function prefix(level: LogLevel): string {
  // Use UTC so we're all looking at the same time when comparing logs.
  const timestamp = new Date().toISOString();

  const stream = level === "ERROR" || level === "WARN" ? process.stderr : process.stdout;
  const label = styleText(colours[level], `[${level}]`, { stream });

  return `[${timestamp}] ${label}`;
}

export const logger = {
  info(message: string): void {
    console.log(prefix("INFO"), message);
  },

  warn(message: string): void {
    console.warn(prefix("WARN"), message);
  },

  error(message: string, error?: unknown): void {
    console.error(prefix("ERROR"), message);

    if (error instanceof Error) {
      console.error(error.stack ?? error.message);
    }
  },

  debug(message: string): void {
    // The console gets rather busy with this enabled.
    if (debugEnabled) {
      console.debug(prefix("DEBUG"), message);
    }
  },
};
