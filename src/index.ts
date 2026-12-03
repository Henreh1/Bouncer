import { Client, Events, GatewayIntentBits } from "discord.js";

const token = process.env.DISCORD_TOKEN;

// Would be rather difficult to log in without this.
if (!token) {
  throw new Error("Missing DISCORD_TOKEN. Check your .env file.");
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

// Bouncer is officially bouncing.
client.once(Events.ClientReady, (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}`);
  console.log(`Currently in ${readyClient.guilds.cache.size} server(s).`);
});

await client.login(token);
