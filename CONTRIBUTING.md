# Contributing to Bouncer

So you want to help with Bouncer? Lovely stuff :D

Bouncer is a moderation bot built specifically for the Dead as Disco Discord
community. The idea is to give the moderation team something we can actually
tailor to our needs.

Whether you're fixing a bug, adding a command or pointing out something
incredibly stupid I've done, contributions are welcome.

If you're here to get your bot running, start with [Getting set up](#getting-set-up).
If you've already managed to lock yourself out of `/ping`, skip to
[Setting up staff roles](#setting-up-staff-roles).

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
4. Install the bot in your test server with the `bot` and `applications.commands`
   scopes. The bot itself doesn't need Administrator for any of our current
   commands.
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
| `BOUNCER_DATA_DIR`  | Optional directory for storing Bouncer's data |

If you're adding a new environment variable, please remember to update
`.env.example` and this table so the rest of us know it exists.

For required environment variables, use the `requireEnv()` helper in
`src/config/environment.ts`. It'll complain if the variable is missing
or empty, which saves us finding out at a considerably less convenient time.

## Local database

Bouncer uses SQLite, which is included with our version of Node.js.
You don't need to install or run a separate database server.

By default, Bouncer stores `bouncer.sqlite` in a `.bouncer` folder in your
home directory.

You can change this by setting `BOUNCER_DATA_DIR` in your `.env` file.
Unless you've got a particular reason to change it, you're fine leaving
it alone.

Please don't commit your database to the repository. I would rather
not have everyone's moderation history available on GitHub.

### Database migrations

Bouncer sorts out its database when it starts up. If you've pulled changes
that include a new migration, restarting Bouncer will apply it for you.

A migration is a change to the database that we can apply to an existing
installation. I'd quite like to avoid telling the moderation team they've
lost six months of moderation history because I wanted another column
in a table.

If you need to change the database, have a look at
[`001-server-settings.ts`](src/database/migrations/001-server-settings.ts)
for an example.

1. Create a file in `src/database/migrations` using the next available number.
2. Export your SQL as the default export.
3. Import it in [the migrations index](src/database/migrations/index.ts).
4. Add it to the bottom of the `migrations` array.
5. Test it on a fresh database and one containing existing data.

Bouncer keeps track of how far it's got through that array. The order of
the array matters. The numbers in the filenames are there for our benefit.

Please don't edit, remove or reorder released migrations. If something
needs correcting, add another migration. If someone else has merged one
whilst you've been working on yours, check the numbering and order against
`main` before merging your PR.

The [migration runner](src/database/migration.ts) applies all outstanding
migrations in one transaction. If one fails, the whole batch rolls back
and Bouncer stops before connecting to Discord. It'll also stop if your
database is newer than the version of Bouncer you're running.

[Migration 003](src/database/migrations/003-server-setup.ts) marks setup
as complete for servers that already have staff roles in the database.
If you've been helping since before we had `/setup`, that might explain
why Bouncer reckons you've already done it.

### Database repositories

Functions for reading and writing data live in `src/database/repositories`.
Please keep queries in the relevant repository wherever possible. It saves
us digging through half the commands directory when we change how something
is stored.

Use parameterised queries when passing values to SQL statements. Keep
Discord IDs as strings. Some of them are large enough for JavaScript to
start taking liberties with the last few digits.

### Server settings

When Bouncer starts, it loads the settings for `DISCORD_GUILD_ID` and
creates a record if it's the first time we've seen that server. Each
server gets its own settings, so switching test servers won't overwrite
the previous server's choice of moderation forum.

Have a look at the [server settings repository](src/database/repositories/server-settings.ts)
if you need to read or update those settings.

If you're adding something configurable, think about who'll need to
change it. Things Bouncer needs to start up belong in the environment.
Things the moderation team should be able to change belong in the server
settings. I'd quite like them to be able to change a channel without
having to learn TypeScript or wake one of us up.

## Running Bouncer

Once you've sorted your `.env` file, you'll need to register the slash
commands with Discord.

```sh
npm run deploy:commands
```

This registers the commands in the test server you've specified in your
`.env` file. If you've pulled a branch with a new command and you're
wondering where it's got to, run this again.

Once that's done, you can start Bouncer.

```sh
npm run dev
```

You should see something along these lines in the terminal.

```text
[INFO] Starting Bouncer...
[INFO] Loaded 4 command(s).
[INFO] Database connection established.
[INFO] Database ready (version 3).
[INFO] Server settings loaded.
[INFO] No moderation forum has been configured yet.
[INFO] Logged in as Bouncer#1234
[INFO] Connected to 1 server(s).
[INFO] Bouncer is bouncing!
```

Don't worry if Bouncer tells you there's no moderation forum configured
on your first run. That's expected. The database version and command count
will change as we add things.

### Setting up staff roles

Leave Bouncer running and head over to your test server.

1. Pick a Discord role you can give yourself. If your server consists
   entirely of you and a bot, one ordinary role will do nicely.
2. As the server owner or someone with Administrator, run
   [`/setup`](src/commands/settings/setup.ts). Only you can see the menu.
3. Select your **Community Manager** role. **Senior Moderator** and
   **Moderator** are optional. Use a different role for each. Bouncer
   won't accept `@everyone` or roles managed by Discord or an integration.
4. Press **Save settings**. If you cancel or leave the menu open for five
   minutes, nothing gets saved.
5. Give yourself one of the roles you selected and run
   [`/permissions`](src/commands/general/permissions.ts). Only you should
   see the reply. Check the role under **Your permissions come from**.
6. Give yourself the **Community Manager** role you picked and run
   [`/settings`](src/commands/settings/settings.ts). Press **Manage staff**
   and pick a role. You can have a nose through its permissions here.
   Editing is still on the to-do list.
7. Try [`/ping`](src/commands/general/ping.ts) too. You should get `Pong!`.

Setup tells Bouncer which roles to recognise. You still assign those
roles to people in Discord. Owning the server gets you through setup,
but you can absolutely still be denied access to your own `/ping`
command. I've tested this quite extensively :D

If the command doesn't appear at all, check
[Discord's command permissions](#hiding-commands-from-ordinary-members).
If Bouncer replies saying you haven't got permission, check which role
you've given yourself. Removing it and putting it back is a handy way
to test access. Changes take effect on the next command.

**Setup is a one-off for each server in that database.** The first person
to save wins. We haven't got a menu for changing those assignments or
recovering management access yet. Renaming a role is fine. Deleting it
and making another one with the same name gives it a different ID.

### Trying setup again

If you're working on the menu, you'll get through quite a few first runs.
Keep your usual database. Stop Bouncer with `Ctrl+C` and open a new
terminal in the project folder. Check you're using your development
bot and test server as usual.

If you're using Command Prompt in VS Code, pick PowerShell from the
terminal dropdown for this bit. Give this run its own data folder.

```powershell
$env:BOUNCER_DATA_DIR = Join-Path ([System.IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
npm run dev
```

In Bash or zsh you can do the same for a single run.

```sh
test_dir=$(mktemp -d) && BOUNCER_DATA_DIR="$test_dir" npm run dev
```

The terminal setting takes precedence over the value in `.env`. Bouncer
creates a fresh database in that folder when it starts. Run `/setup`.
Your Discord roles and command visibility settings stay exactly as you
left them. Only the database has changed.

When you're done, stop Bouncer, close that terminal and run `npm run dev`
in your original one. Your usual settings will be there. The test database
stays in its temporary folder until it gets cleaned up. You can leave
`.env` alone and carry on using the same registered commands.

### Restarting Bouncer

You can stop Bouncer with `Ctrl+C`. This gives it a chance to disconnect
from Discord and close the database connection.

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

| Command                   | What it does                                                         |
| ------------------------- | -------------------------------------------------------------------- |
| `npm run deploy:commands` | Registers or updates slash commands in your test server              |
| `npm run dev`             | Starts the development bot                                           |
| `npm run clean`           | Removes the compiled output                                          |
| `npm run build`           | Clears the previous build and compiles the TypeScript                |
| `npm run typecheck:watch` | Continuously checks TypeScript as you work                           |
| `npm start`               | Runs the compiled application                                        |
| `npm run typecheck`       | Checks for TypeScript errors                                         |
| `npm run lint`            | Checks for linting issues                                            |
| `npm run lint:fix`        | Fixes what ESLint can fix                                            |
| `npm run format`          | Formats the project                                                  |
| `npm run format:check`    | Checks the formatting                                                |
| `npm test`                | Runs the automated tests                                             |
| `npm run check`           | Checks formatting, lint and types, runs tests and builds the project |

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

  permission: "staff",

  async execute(interaction) {
    await interaction.reply("Hello :D");
  },
} satisfies Command;
```

`data` tells Discord what to show when someone types `/`. `permission` tells
Bouncer who's allowed to use the command and `execute` is what runs when
they do. The [`Command` type](src/types/command.ts) keeps us all using the
same format.

The `.js` on the import is intentional. That's what the file will be called
once TypeScript has compiled it.

The [command loader](src/handlers/command-loader.ts) goes through
`src/commands` and all its subfolders when Bouncer starts. Pop your command
in whichever folder makes sense. There's no list to update in `src/index.ts`.

Please keep helpers outside that folder. The loader will try to load them
as commands and complain. It'll also complain if two commands have the same
name, even if they're in different folders.

### Using the command context

If all you need is the interaction, stick with the `/hello` example.
For anything that needs server settings or staff roles, use
`async execute(interaction, context)`.

[The entry point](src/index.ts) supplies a [CommandContext](src/types/command.ts)
for each command. Both functions do their work when you call them.

- `context.getDatabase()` gives you Bouncer's open SQLite connection.
  Pass it to the relevant repository function. Bouncer closes it on
  shutdown, so please don't close it halfway through someone else's evening.
- `context.getStaffRoles()` looks up the caller's configured staff roles
  for this server. Each match gives you the Discord `roleId`, the
  `preset` and any `overrides`. You'll get an empty array if none match.

If you need to display someone's preset, use `getHighestStaffPreset(roles)`.
It returns `null` if they haven't got one. To check whether they can do
something, pass **all** the matched roles to `hasPermission(roles, permission)`.
Two roles can share a preset and disagree about whether you're allowed
to ban someone. We've already had the pleasure of working that one out
in [access.ts](src/permissions/access.ts).

The [permissions panel](src/ui/permissions-panel.ts) uses both helpers.
Have a look there if you need to show the actual Discord roles too.

For a database example, a command next to `/ping` can import `getServerSettings`
from `../../database/repositories/server-settings.js` and `MessageFlags`
from `discord.js`. Inside `execute(interaction, context)` you could do this.

```ts
if (!interaction.guildId) return;

const settings = getServerSettings(context.getDatabase(), interaction.guildId);

await interaction.reply({
  content: settings?.setupComplete ? "Setup complete." : "We still need to run /setup.",
  flags: MessageFlags.Ephemeral,
});
```

If you're writing a test, you can supply your own context with an in-memory
database and whichever pretend staff roles you need.

### Command permissions

Every command needs to tell Bouncer who's allowed to use it.

If you're adding something that any member of staff should be able to
use, put `permission: "staff"` like we did with `/hello` and `/ping`.

If you're adding something a little more consequential, such as the
ability to remove someone from the server, please be a bit more specific.

| Permission        | What it's for                                      |
| ----------------- | -------------------------------------------------- |
| `public`          | Anyone Discord allows to use the command           |
| `staff`           | Anyone with a configured staff role                |
| `setup`           | Server owner or Administrator during initial setup |
| `rules.send`      | Sending rule reminders                             |
| `moderation.log`  | Logging moderation actions                         |
| `moderation.ban`  | Banning members                                    |
| `settings.manage` | Managing Bouncer's settings                        |

Keep `setup` for initial configuration. The handler checks the caller's
Discord permissions because there may be no staff roles yet. The command
checks whether setup is complete and the database checks again on save.
We use `settings.manage` to open `/settings` and check it again as you
move around the menu. Keep that check on anything that saves changes too.

We don't currently have any public commands. We might give the community
some toys to play with eventually, hence the option being there.

If you leave the permission out or misspell it, the command loader will
complain. I'd rather find out that way than discover I've made `/ban`
available to everyone.

The [command handler](src/handlers/command-handler.ts) checks the permission
before calling `execute`. If someone hasn't got it, Bouncer replies privately
and stops there. You don't need to repeat that check in each command.

You'll still need to check whether the moderator can act on that particular
member and whether Discord will let Bouncer carry out the action.

Please keep role names, role IDs and individual users out of the command
itself. If we change who can do something, I'd quite like to avoid going on
a little adventure through the entire commands folder.

If you need a new permission, add it in
[access.ts](src/permissions/access.ts), decide which presets should have
it by default and update the table above. Give it a name in
[`permissionNames`](src/ui/permissions-panel.ts) as well. That way it'll
turn up in `/permissions` with something vaguely readable next to it.

### Staff roles and presets

We've got three presets, from lowest to highest.

- `moderator`
- `senior_moderator`
- `community_manager`

Each has a set of default permissions. A role can have an individual
permission switched on or off. Removing that override restores the
preset's default.

A Senior Bouncer might still have their regular Bouncer role. In that
case we only look at the Senior Bouncer role, including its overrides.
Moving the roles about in Discord won't change which preset wins.

If someone has several roles tied for the highest preset, an explicit
denial on any of those roles wins for that permission.

For staff commands, Bouncer checks the caller's Discord role IDs
against the [staff roles](src/database/repositories/staff-roles.ts)
configured for that server. You can rename a role as often as you fancy.
Just bear in mind that deleting it and making another one with the same
name gives you a different ID.

Bouncer ignores `@everyone`. Having Administrator in Discord doesn't
automatically give you a Bouncer preset either.

Bouncer reads staff permissions from SQLite when it needs them. Changing
an override takes effect on the next command.

Commands using `staff` only need you to have a configured staff role.
This is handy for things like `/ping`, where there's absolutely no reason
to check whether you're allowed to ban someone.

Commands using `public` skip the staff role lookup altogether.

You can [set up staff roles](#setting-up-staff-roles) in your test server
or [test permissions locally](#testing-permissions). We can store individual
overrides already. The Discord menu for editing them is still on the to-do list.

### Hiding commands from ordinary members

Discord has its own command permissions which determine who can see and
use an application's slash commands.

Ideally, someone looking for a music command shouldn't have to scroll past
half a dozen ways of removing themselves from the server.

To replicate our setup in your test server:

1. Use the same Discord roles you picked in `/setup`.
2. Go to **Server Settings > Integrations** and select your development bot.
3. Under **Command Permissions**, disable access for `@everyone`.
4. Add your staff roles and allow them to use Bouncer.
5. Leave all channels enabled unless you're testing channel restrictions.
6. Save your changes.

These settings apply to the app as a whole. Check any individual command
overrides too. We register `/setup` with Administrator as its default.
If you want to check what an ordinary member actually sees, try it with
a non-admin test member.

Server owners and administrators can still see and use slash commands
regardless of these Discord restrictions. Bear this in mind if you're
trying to work out why you can still see everything on your own server.

Bouncer will still check your permissions before running a restricted
command. Giving someone access through Discord doesn't automatically
give them a staff role in Bouncer.

Likewise, marking a command as `public` in the code won't make it appear
for ordinary members if Discord is still hiding it.

If you're adding a command intended for everyone, remember to account for
both of these things.

### When do I need to deploy commands?

If you've just added `/hello`, stop Bouncer with `Ctrl+C`, run
`npm run deploy:commands`, then `npm run dev` and give it a go in your
test server.

Do the same if you change anything in `data`, such as the name, description,
options or Discord's default command permissions.

If you've only changed `permission` or what happens inside `execute`,
just restart Bouncer.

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

If someone gives you an invalid option or tries to moderate someone they
can't, tell them what's wrong and return. For unexpected errors, let them reach the
[command handler](src/handlers/command-handler.ts). It logs the error and
handles the reply depending on whether you've already replied or deferred.
There's no need to copy the same `try/catch` into every command.

Please give the command a go in your test server before opening a PR.
Let us know what you tried and anything you couldn't test in Discord.

### Panels and interactive menus

A plain reply is fine for `/ping`. For menus and confirmations, we've got
[shared panel helpers](src/ui/panels.ts). `panel()` gives you a container
with an accent colour and some text. You can add more text with `text()`,
along with buttons and dropdowns like the ones in the
[setup menu](src/ui/setup-menu.ts).

| Kind      | Colour | When to use it                          |
| --------- | ------ | --------------------------------------- |
| `menu`    | Purple | Someone's choosing what to do           |
| `success` | Green  | We've done what they asked              |
| `warning` | Amber  | Something needs their attention         |
| `error`   | Red    | We couldn't carry out the action        |
| `neutral` | Grey   | They've cancelled or the menu timed out |

For a command in `src/commands/general`, import `panel` from
`../../ui/panels.js` and `MessageFlags` from `discord.js`. Here's a private
reply you can use inside `execute`.

```ts
await interaction.reply({
  flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
  components: [panel("neutral", "Cancelled. Nothing was saved.")],
  allowedMentions: { parse: [] },
});
```

With [Components V2](https://docs.discord.com/developers/components/overview),
put the message text in the components. Leave the usual top-level
`content` and `embeds` out. Keep mentions switched off when you're
displaying roles or quoting something someone else wrote. Remember
to set `allowedMentions` on edits that include mentions too.

If you're adding something interactive, have a look at `showSetupMenu()`.
There are a few things worth nicking from it.

- Keep selections local to each open menu. Listen on that message and
  check who's pressing the buttons.
- Explain why a button is disabled. Let people change their mind or
  cancel without saving anything.
- Acknowledge the click with `deferUpdate()` if you've got work to do
  before editing the message.
- Check permissions again when they press Save. Someone can lose a role
  whilst the menu is open. Fetch the current roles before saving assignments.
- Give the menu an expiry time, remove the controls when you're done and
  stop the collector. If you restart Bouncer, open a fresh menu.

If you're adding a page to `/settings`, the [menu](src/ui/settings/menu.ts)
handles the clicks. The [home page](src/ui/settings/home.ts),
[staff list](src/ui/settings/staff.ts) and [role details](src/ui/settings/role.ts)
build what you see in Discord.

Try pressing **Manage staff** and then **Close** whilst Bouncer is still
fetching the roles. Discord wants an answer to both clicks. That's why
we acknowledge each one in the collector filter and edit the message
in order. If you're adding a button that opens a modal, leave that click
out of `deferUpdate()` so you can answer it with `showModal()`.

The [setup command](src/commands/settings/setup.ts) checks whether setup
is complete before opening the menu. The [setup repository](src/database/repositories/server-setup.ts)
checks again inside the transaction that saves the roles. Please keep
both checks. Two people can open the menu whilst setup is still available
and we'd quite like the first person's choices to survive the second
person pressing Save.

## Writing tests

We use Node's built-in test runner. You can run the tests without starting
Bouncer or connecting to Discord.

```sh
npm test
```

They're also included in `npm run check`, so GitHub runs them on pull
requests against `main`.

Put your tests in the `tests` directory at the root of the project. Name
the file something like `server-settings.test.js`.

That's `.test.js`, singular. Ask me how I know.

If you've added a test, check that its name actually appears in the output.
The other tests can all pass quite happily whilst yours is sat in the
wrong folder.

If you're fixing a bug, try writing a test that reproduces it first.
That way we'll know if someone manages to break it again.

### Testing permissions

If you're adding or changing a permission, please test what happens
when someone has it and when they don't.

The [permission tests](tests/permissions.test.js) cover matching roles,
presets and overrides. The [command handler tests](tests/command-handler.test.js)
use pretend Discord interactions and an in-memory database to check what
actually runs. You can run the lot with `npm test` without a bot token.

The [`/permissions` tests](tests/permissions-command.test.js) run the
command through the handler and check the reply we'd send to Discord.
For instance, giving a Moderator permission to ban should change the
cross to a tick whilst still showing them as a Moderator.

To run just those tests, use the following from the project root.

```sh
node --import tsx --test tests/permissions-command.test.js
```

If you set up both moderator roles in your test server, give yourself
both and run `/permissions`. The senior role should appear under
**Your permissions come from** and the regular one under
**Other staff roles you have**. Take the senior role away and run it
again. The regular role should move up and the second section should
disappear.

To check [who can see the commands](#hiding-commands-from-ordinary-members),
try the command picker as an ordinary member with no staff roles or
Administrator access. With the settings above, none of Bouncer's commands
should appear. I can take every role off myself and still see the lot as
the server owner.

If you're changing [how we read a member's roles](src/permissions/interaction.ts),
try both examples in the handler tests. Sometimes we get a list of role
IDs directly and sometimes we get a member with a role cache.

Please check the command didn't run when it shouldn't have. Getting a
lovely message telling you that you can't ban someone is somewhat
redundant if we've gone ahead and banned them anyway.

### Testing interactive commands

The [setup menu tests](tests/setup-menu.test.js) run the actual command
with pretend Discord interactions and an in-memory database. You can run
just those tests from the project root.

```sh
node --import tsx --test tests/setup-menu.test.js
```

In that file, `runMenu(t, [["manager", manager], ["mod", mod], ["save"]])`
picks two roles and presses Save. You get the replies and the database
back so you can check both. Running out of clicks simulates the timeout.
Thankfully we don't have to sit there for five minutes every time.

For changes to setup, check what happens if a role disappears or the
person loses Administrator before saving. The
[interaction permission tests](tests/interaction-permissions.test.js)
cover who can start setup and the
[server setup tests](tests/server-setup.test.js) cover saving and rolling back.

Give it a go in Discord too. Here's a handy check using a
[fresh test database](#trying-setup-again).

1. Open `/setup` twice. Pick different roles in the two menus.
2. Save the first one, then try saving the second. The first choices
   should stick and the second menu should tell you what's happened.
3. Give yourself a role from the first menu and try `/ping`. Stop Bouncer
   and start it again in the same terminal using the same data folder.
   In PowerShell, just run `npm run dev`. In Bash or zsh, run
   `BOUNCER_DATA_DIR="$test_dir" npm run dev`.
4. Try `/ping` again. You should still get `Pong!`, and `/setup` should
   tell you the server is already set up.
5. Remove all your configured staff roles. Bouncer should deny `/ping`.
   Give yourself one back and it should work straight away.

If you're testing the layout, check the actual Discord message as well.
The tests can't tell us if we've made something a pain to use on a phone.

### Testing the settings menu

The [menu tests](tests/settings-menu.test.js) click through `/settings`.
The [page tests](tests/settings-pages.test.js) cover things like missing
roles, manual permissions and what happens if you've somehow ended up
with 26 staff roles.

```sh
node --import tsx --test tests/settings-menu.test.js tests/settings-pages.test.js
```

In your test server, give yourself just the Community Manager staff role.

1. Open `/settings` twice. Pick a role in one menu, go **Back** and press
   **Close**. The other menu should still work.
2. Take the role off yourself and press **Manage staff** in the other
   menu. Bouncer should tell you you've lost access and remove the buttons.
3. Give yourself the role again and open a fresh menu. Leave it alone for
   five minutes. You should get the timeout message and no buttons.

Take the role off your account for that second bit. Please don't delete
the role from your server or you'll have a much more interesting afternoon.

### Testing database changes

Use a fresh in-memory SQLite database for each test. For example, this
checks that a new database gets all the migrations.

```js
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

import { runMigrations } from "../src/database/migration.ts";
import { migrations } from "../src/database/migrations/index.ts";

test("A new database receives all migrations", (t) => {
  const database = new DatabaseSync(":memory:");
  t.after(() => database.close());

  runMigrations(database, migrations);

  assert.equal(database.prepare("PRAGMA user_version").get().user_version, migrations.length);
});
```

This gives you a database to mess around with without touching the one
your development bot uses. If you're changing how we store something,
put some made-up data in there first and check it survives the upgrade.

Have a look at the [migration tests](tests/migrations.test.js) and
[server settings tests](tests/server-settings.test.js) for more examples.

### A few things to keep in mind

- Give your tests names that tell us what broke.
- Test what happens when things go wrong as well.
- Each test should work on its own, regardless of which ones ran before it.
- Keep tests independent of your local `.env` file and Discord.
- Don't use real moderation records or member information as test data.
- Clean up any resources your tests create, even if the test fails.

If you've changed how something works in Discord, give it a go with your
development bot as well. Passing a bunch of automated tests doesn't
necessarily mean you've managed to get Discord to do what you wanted.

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

You're more than welcome to have a bit of personality in your comments.
You've probably noticed I've already taken full advantage of this.
Just make sure they're still helpful to whoever ends up reading them.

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

Here are a few examples you can use in a file in `src`.

```ts
import { logger } from "./utils/logger.js";

logger.info("Bouncer is bouncing!");
logger.warn("Couldn't find the moderation log channel.");
logger.debug("Loading commands...");
```

If something optional fails, like posting a startup message to a log
channel, you can pass the error to the logger and carry on. Keeping
the logger import from above, that might look something like this.

```ts
import type { TextChannel } from "discord.js";

export async function announceStartup(logChannel: TextChannel) {
  try {
    await logChannel.send("Bouncer is online.");
  } catch (error) {
    logger.error("Couldn't post the startup message.", error);
  }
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

GitHub checks pushes for some types of credentials. It can miss things,
so please still check what you're committing. If you find a leak or
another security issue, [let us know privately](SECURITY.md).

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

Run `npm run check` before pushing. You can leave your test bot switched
off for this bit.

When you open or update a pull request against `main`, have a look at
the **Checks** tab.

- [Bouncer CI](.github/workflows/ci.yml) runs Prettier, ESLint and the
  TypeScript check on Linux. We run the tests and build Bouncer on both
  Windows and Linux. The same workflow runs when we merge into `main`.
- **Bouncer checks** tells you whether both jobs passed. If it's red,
  open the Windows or Linux job that failed and expand the first failed
  step. That's where the useful bit of the error usually lives.
- [Review dependencies](.github/workflows/dependency-review.yml) checks
  what your PR adds or updates. A newly introduced dependency with a
  known high or critical vulnerability will fail this check. Have a look
  at the summary for affected packages and any suggested versions.
- GitHub runs CodeQL on our JavaScript, TypeScript and Actions workflows.
  If it flags something, have a look at how the code is being used. If
  you've found a security issue, please [report it privately](SECURITY.md).

If you spot a typo about three seconds after pushing and push again,
GitHub can cancel the earlier CI and dependency review runs. Check the
results on your latest commit.

### Dependency updates

[Dependabot](.github/dependabot.yml) checks npm and our GitHub Actions
on Monday mornings. We group minor and patch updates separately for
the bot, the development tools and the workflows. Major updates get
their own PRs. Security fixes can turn up during the week too.

Give these the same once-over as any other PR. If we're updating
discord.js, for example, check the release notes and give the affected
commands a go in your test server. Dependabot has yet to volunteer to
sit there clicking through `/settings`.

### Overriding reviews

As the repository owner, I can override the review requirement if necessary.
I'd still like to have my own changes reviewed wherever possible, given
that I'm just as capable of breaking things as everyone else.

The automated checks apply to everyone, myself included.

## Found a bug?

If it could let someone see or do something they shouldn't, please
[report it privately](SECURITY.md). For ordinary bugs, open an issue
and include as much relevant information as you can.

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
