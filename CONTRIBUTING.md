# Contributing to Bouncer

So you want to help with Bouncer? Lovely stuff :D

Bouncer is a moderation bot built specifically for the Dead as Disco Discord
community. The idea is to give the moderation team something we can actually
tailor to our needs.

Whether you're fixing a bug, adding a command or pointing out something
incredibly stupid I've done, contributions are welcome.

## Before you start

If you're planning on adding a fairly substantial feature, please have a chat
with us first or open an issue. Would be a bit awkward if two of us spent an
evening implementing the exact same thing.

For smaller fixes, feel free to crack on and open a pull request.

## Getting set up

You'll need the following:

- Node.js 26
- npm
- Git
- An editor of your choosing (JetBrains supremacy I am larping, but VS Code is also good)

If you have access to the repository, clone it directly. Otherwise, fork it
first and clone your fork.

```sh
git clone https://github.com/Henreh1/Bouncer.git
cd Bouncer
npm ci
```

## Setting up your development bot

You'll need to create your own Discord bot for testing. You can do this
through the [Discord Developer Portal](https://discord.com/developers/applications).

1. Create a new application and give it whatever name you fancy.
2. Head over to the Bot tab and generate a token.
3. Create a separate Discord server for testing.
4. Invite your bot to your test server.
5. Copy `.env.example` to `.env` and fill in your own details.

Please use your own bot token when working on Bouncer. This allows everyone
to run and test their changes independently without interfering with each
other.

The production bot token will only be used for the live instance of Bouncer.

If you're testing something particularly destructive, please make sure
you're in the right server. I'd rather not have to explain to the rest of
the moderation team why everyone has suddenly been banned.

## Environment variables

All of the environment variables Bouncer uses can be found in `.env.example`.

| Variable            | Description                                   |
| ------------------- | --------------------------------------------- |
| `DISCORD_TOKEN`     | Your development bot's token                  |
| `DISCORD_CLIENT_ID` | Your Discord application's ID                 |
| `DISCORD_GUILD_ID`  | The ID of your test server                    |
| `BOUNCER_DEBUG`     | Enables additional logging when set to `true` |

If you're adding a new environment variable, please remember to update
`.env.example` and this table so the rest of us know it exists.

For required environment variables, use the `requireEnv()` helper in
`src/config/environment.ts`. It'll complain if the variable is missing
or empty, which saves us finding out at a considerably less convenient time.

## Running Bouncer

Once you've sorted your `.env` file, you'll need to register the slash
commands with Discord.

```sh
npm run deploy:commands
```

This registers the commands in the test server you've specified in your
`.env` file.

Once that's done, you can start Bouncer.

```sh
npm run dev
```

You should see something along these lines in the terminal.

```text
[INFO] Starting Bouncer...
[INFO] Loaded 1 command(s).
[INFO] Logged in as Bouncer#1234
[INFO] Connected to 1 server(s).
[INFO] Bouncer is bouncing!
```

Head over to your test server and give `/ping` a go. Bouncer should
respond with `Pong!`.

You'll need to manually restart Bouncer when you want to test your changes.

Discord rate limits how often a bot can identify with the Gateway. Having
the bot restart every time someone saves a file seems like a rather good
way of annoying Discord, especially if you've got auto-save enabled.

If you'd like to automatically check your TypeScript while working, you
can run the following in a separate terminal:

```sh
npm run typecheck:watch
```

This will check your code whenever you save changes without restarting
the bot.

If you want to test the compiled version, stop the development instance
and run:

```sh
npm run build
npm start
```

## Useful commands

| Command                   | What it does                                               |
| ------------------------- | ---------------------------------------------------------- |
| `npm run deploy:commands` | Registers or updates slash commands in your test server    |
| `npm run dev`             | Starts the development bot                                 |
| `npm run clean`           | Removes the compiled output                                |
| `npm run build`           | Clears the previous build and compiles the TypeScript      |
| `npm run typecheck:watch` | Continuously checks TypeScript as you work                 |
| `npm start`               | Runs the compiled application                              |
| `npm run typecheck`       | Checks for TypeScript errors                               |
| `npm run lint`            | Checks for linting issues                                  |
| `npm run lint:fix`        | Fixes what ESLint can fix                                  |
| `npm run format`          | Formats the project                                        |
| `npm run format:check`    | Checks the formatting                                      |
| `npm run check`           | Checks formatting, lint and types, then builds the project |

Running `npm run build` clears the `dist` folder before compiling the
project. This stops old commands hanging around after they've been
renamed or removed.

Please don't put anything important in there. It won't be there for
very long.

## Adding a slash command

Have a look at [`/ping`](src/commands/general/ping.ts) first. It's deliberately
boring, which makes it quite handy to copy.

Say we wanted a `/hello` command. We'd create `src/commands/general/hello.ts`
and put the following in it.

```ts
import { SlashCommandBuilder } from "discord.js";
import type { Command } from "../../types/command.js";

export default {
  data: new SlashCommandBuilder().setName("hello").setDescription("Say hello to Bouncer.").toJSON(),

  async execute(interaction) {
    await interaction.reply("Hello :D");
  },
} satisfies Command;
```

`data` tells Discord what to show when someone types `/`. `execute` is what
Bouncer runs when they actually use the command. The [`Command` type](src/types/command.ts)
keeps us all using the same format.

The `.js` on the import is intentional. That's what the file will be called
once TypeScript has compiled it.

The [command loader](src/handlers/command-loader.ts) goes through
`src/commands` and all its subfolders when Bouncer starts. Pop your command
in whichever folder makes sense. There's no list to update in `src/index.ts`.

Please keep helpers outside that folder. The loader will try to load them
as commands and complain. It'll also complain if two commands have the same
name, even if they're in different folders.

### When do I need to deploy commands?

If you've just added `/hello`, stop Bouncer with `Ctrl+C`, run
`npm run deploy:commands`, then `npm run dev` and give it a go in your
test server.

Do the same if you change anything in `data`, such as the name, description,
options or default permissions.

If you've only changed what happens inside `execute`, just restart Bouncer.
Discord doesn't need to be informed every time I change my mind about
whether "Hello" should have an exclamation mark.

The [deploy script](src/scripts/deploy-commands.ts) registers each command
individually in `DISCORD_GUILD_ID`. If you rename or delete one, the old name
stays registered until it's removed separately. Once you've restarted
Bouncer, using the old name will get you a "currently unavailable" reply.
Please mention any old names in your PR so we know what to tidy up.

### Replies and errors

For something quick like `/ping`, `await interaction.reply(...)` is fine.
If you're going to be waiting on something, defer the reply first and use
`editReply()` once you're done.

For example, if only the person running the command should see the result,
import `MessageFlags` from `discord.js` and do this inside `execute`.

```ts
await interaction.deferReply({ flags: MessageFlags.Ephemeral });

// Do whatever we're waiting on here.

await interaction.editReply("All sorted.");
```

Decide whether the reply needs to be private when you defer it. You can't
make a public reply private by editing it afterwards. If you need to send
another message, use `followUp()` and set its visibility too.

If someone gives you an invalid option or doesn't have permission, tell
them what's wrong and return. For unexpected errors, let them reach the
[command handler](src/handlers/command-handler.ts). It logs the error and
handles the reply depending on whether you've already replied or deferred.
There's no need to copy the same `try/catch` into every command.

Please give the command a go in your test server before opening a PR.
If it has a permission check, try it with and without the permission.
Let us know what you tried. GitHub can tell us whether the code builds,
but it's yet to tell me whether I've accidentally let everyone use `/ban`.

## Branches

Please create a separate branch for whatever you're working on.

Try to give it a name that tells us roughly what you're doing.

For example:

- `feature/warn-command`
- `feature/mod-logs`
- `fix/timeout-permissions`
- `refactor/command-handler`
- `docs/update-readme`
- `setup/github-actions`

You can create a branch using:

```sh
git switch main
git pull --ff-only
git switch -c feature/your-feature
```

Please open a pull request when you're ready to merge into `main`.

## Code style

We use TypeScript, ESLint and Prettier. Most of the formatting is already
sorted for you.

A few things to keep in mind:

- Use `camelCase` for variables and functions.
- Use `PascalCase` for classes, interfaces and types.
- Use `UPPER_SNAKE_CASE` for environment variables and shared constants.
- Use `kebab-case` for file names.
- Give things sensible names.
- Avoid `any` where possible. We picked TypeScript for a reason.
- Handle errors, especially when interacting with Discord.
- Keep things reasonably simple.

Please run `npm run format` before submitting your changes.

## Comments

Please comment anything that might leave the next person wondering why on
earth you've done it that way.

If something is a workaround, explain what we're working around. If there's
a weird Discord limitation, mention it.

You don't need to explain what every line of TypeScript does. Just keep in
mind that someone is going to have to come back and read this in six months.

Knowing me, that someone will probably be me.

## Logging

We've got a logger in `src/utils/logger.ts`. Please use it wherever possible
so our logs are consistent and relatively easy to read.

There are four logging levels available.

| Level   | When to use it                                      |
| ------- | --------------------------------------------------- |
| `info`  | General information about what Bouncer is doing     |
| `warn`  | Something unexpected happened but we can carry on   |
| `error` | Something has gone wrong                            |
| `debug` | Extra information for figuring out why things broke |

For example, from a file in `src`:

```ts
import { logger } from "./utils/logger.js";

logger.info("Bouncer is bouncing!");
logger.warn("Couldn't find the moderation log channel.");
logger.debug("Loading commands...");
```

If something optional fails, like posting a startup message to a log
channel, you can pass the error to the logger and carry on.

```ts
try {
  await logChannel.send("Bouncer is online.");
} catch (error) {
  logger.error("Couldn't post the startup message.", error);
}
```

This gives us a stack trace when an Error is thrown, which is considerably
more useful than just telling us something broke.

All timestamps are in UTC so we don't have to sit there working out what
time it was for everyone else.

Debug logging is disabled by default. If you need it, set
`BOUNCER_DEBUG=true` in your `.env` file and restart Bouncer.

Please try to keep particularly noisy logs behind `logger.debug()`.
I'd quite like to be able to read the console without having to pause
the rotation of the earth.

Also, please don't log bot tokens or anything else that should be kept private.

## Adding dependencies

Have a quick look at what we're already using before installing another
package.

If you're adding a dependency, include the updated `package-lock.json` in
your commit and mention what the package is for in your pull request.

## Working on moderation features

Remember that this bot is going to be used by actual moderators on an actual
server.

When working on moderation commands, make sure you've considered:

- Whether the person running the command has permission to use it.
- Whether Bouncer has permission to carry out the action.
- What happens if the action fails.
- What feedback the moderator receives.
- Whether the action needs to be logged.

Please test moderation features in a separate Discord server.

I'd quite like to avoid accidentally timing out half the Dead as Disco
server while testing something.

## Bot tokens and sensitive information

Your `.env` file is already included in `.gitignore`.

Please keep it that way :D

- Never commit bot tokens, API keys or other credentials.
- Never share your bot token with other contributors.
- If you accidentally expose a token, regenerate it immediately.
- Keep private moderation logs, reports and member information out of
  public issues and pull requests.

## Commit messages

Try to make your commit messages descriptive enough that we can tell what
changed without having to open the diff.

Good:

- `Add permission checks to the timeout command`
- `Fix moderation logs missing the supplied reason`
- `Update contributor setup instructions`

Less helpful:

- `stuff`
- `fixed it`
- `please work`
- `actually fixed it this time`

I am absolutely going to be guilty of this at some point.

## Pull requests

Before opening a pull request, run:

```sh
npm run format
npm run check
```

GitHub will automatically fill in the pull request description with a
template. Please fill it in as best you can.

The main things we'd like to know are:

- What you've changed.
- Why you've changed it.
- How you've tested it.
- Anything we need to know before merging.

If you've made any changes to how something looks in Discord, screenshots
are always appreciated. Just make sure there's nothing in them that
shouldn't be shared publicly.

If you're fixing an existing issue, please link it in your pull request.
You can use `Closes #123` to automatically close the issue when your
changes are merged.

Feel free to remove any sections of the template that aren't relevant.
If you've fixed a typo, I'm not expecting an essay on the matter.

Try to keep pull requests focused on one feature or fix. Reviewing a new
command becomes considerably more entertaining when someone has also
refactored the entire project in the same pull request.

## Code reviews

All changes go through a pull request.

You'll need at least one approval from another contributor with write access
before your changes can be merged into `main`.

If you push further changes after getting approval, GitHub will dismiss the
previous approval and someone will need to have another look.

Please make sure any review comments have been addressed and conversations
resolved before merging.

If someone requests changes, don't take it personally. We're all going to
write questionable code at some point. Myself especially :D

Larger changes may warrant a few more people having a look, particularly
if you're messing with permissions or moderation functionality.

### Automated checks

Whenever you open a pull request or push changes to an existing one,
GitHub will automatically check the following:

- Formatting
- ESLint
- TypeScript
- Whether the project actually builds

You can run these checks yourself with `npm run check`.

All checks must pass before anything can be merged into `main`.

### Overriding reviews

As the repository owner, I can override the review requirement if necessary.
I'd still like to have my own changes reviewed wherever possible, given
that I'm just as capable of breaking things as everyone else.

The automated checks apply to everyone, myself included.

## Found a bug?

Open an issue and include as much relevant information as you can.

- What happened?
- What did you expect to happen?
- How can we reproduce it?
- Were there any errors in the console?

Remember to remove any sensitive information from logs and screenshots.

## Finally

If you're unsure about something, just ask.

We're all here because we like Dead as Disco and want to make the community
a better place.

Cheers :D (I hate writing this stuff, so I hope it makes sense.)
