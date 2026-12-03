// If we're missing something we need, I'd rather find out when the bot starts.
export function requireEnv(name: string): string {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Missing ${name}. Check your environment variables.`);
  }

  return value;
}

export const debugEnabled = process.env.BOUNCER_DEBUG === "true";
