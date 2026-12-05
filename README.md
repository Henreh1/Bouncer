# 🪩 Bouncer

[![Bouncer CI](https://github.com/Henreh1/Bouncer/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Henreh1/Bouncer/actions/workflows/ci.yml)

A Discord moderation bot we're building for the **Dead as Disco** community
using TypeScript and [discord.js](https://discord.js.org/).

Yes, we were originally going to write this in C++. I changed my mind.
Sorry Drachen :D

> **Early development.** We're testing Bouncer in a separate Discord server.
> Once we've got a working demo, we'd like the rest of the team to give it
> a go. We'll discuss using it on the community server with our Community
> Manager and the studio before anything goes live.

[What works](#what-works-at-the-moment) · [What we're planning](#what-were-planning) · [Roadmap](#roadmap) · [Contributing](CONTRIBUTING.md)

## Why Bouncer?

I'm one of the Bouncers, which is what we call our Discord moderators.
The bot is also called Bouncer. I'm sure this won't get confusing at all.

The idea for this came from the number of times I've thought, "Surely we
could get the bot to do that?" whilst moderating.

Say one of us spots a message that needs removing. We take a screenshot,
copy the member's ID, look for their moderation log, check what's already
in there, remove the message and write up what happened.

Now imagine doing that on your phone whilst the same conversation is still
going on.

I'd quite like to be able to pick the message, tell Bouncer why I'm removing
it and let it sort out the paperwork. That leaves us a bit more time to
actually talk to people.

We can already pick our staff roles in Discord. We'd like to be able to
change the rest of the bot's settings there too.
If we move our logs to another channel, nobody should have to wait for
whoever wrote that bit of the bot to wake up.

## What works at the moment?

You can set Bouncer up from within Discord and use
[`/permissions`](src/commands/general/permissions.ts) to check what
Bouncer will let you do. If you manage Bouncer, you can also use
[`/settings`](src/commands/settings/settings.ts) to look through the
roles you've set up. Only you can see either reply.

We've also got [`/ping`](src/commands/general/ping.ts), which still does
an absolutely cracking job of responding with `Pong!`.

The moderation commands are still on the [roadmap](#roadmap). Most of
the work so far has gone into making sure Bouncer knows who's allowed
to do what and remembers how you've set it up.

### Setting up Bouncer

Once Bouncer is running, the server owner or someone with Administrator
permissions can run [`/setup`](src/commands/settings/setup.ts). Only the
person who ran the command can see the menu.

1. Pick the Discord role you'd like to use for **Community Manager**.
   Anyone with this role will have access to all of Bouncer's permissions
   by default.
2. If you have **Senior Moderators** or **Moderators**, pick a different
   role for each of those too. You can leave either of these blank.
3. Double-check your choices and press **Save settings**.

You can use the roles you've already got, whatever you've called them.
Bouncer won't assign anyone a Discord role or change what that role can
do in Discord. There's no copying IDs or fiddling about with config files.

If you change your mind, press **Cancel**. The menu also closes after
five minutes without saving anything.

**You can only complete setup once per server.** If two of us open the
menu, whoever saves first wins. You can check your choices in `/settings`
afterwards, but you can't change them there yet.

Give yourself one of the roles you picked and run `/permissions`.
You don't need to restart Bouncer.

### Checking your own permissions

Say you've just been made a Senior Bouncer and you've still got your
regular Bouncer role. Run `/permissions` and you should see
**Senior Moderator** at the top. Under **Your permissions come from** you'll see
the Senior Bouncers role. Your regular role gets a mention further down.
You're quite welcome to keep both.

The ticks and crosses take any changes to your role's usual permissions
into account. They only apply to Bouncer. A tick next to **Ban members**
won't change what Discord lets you do, nor will it magically finish
writing the ban command for me.

### Checking a staff role

Say you want to check whether your regular moderators can ban people.
You can now do this without repeatedly giving yourself different roles,
which is a shame as I'd got quite good at that.

Run `/settings`, press **Manage staff** and pick your moderator role.
You'll see what that role can do in Bouncer. Anything someone's changed
by hand will say **Manually allowed** or **Manually denied** next to it.
If you've got several roles yourself, use `/permissions` to see what
that works out to for you.

You'll need **Manage Bouncer's settings** to open the menu. Community
Managers have this by default. The menu closes after five minutes and
the greyed-out bits are still on my to-do list.

### How staff permissions work

Each role you select gets a preset. These are the
[default permissions](src/permissions/access.ts) we've put together for
the moderation tools we're building.

| Preset            | Default permissions                                |
| ----------------- | -------------------------------------------------- |
| Moderator         | Send rule reminders and log moderation actions     |
| Senior Moderator  | Everything above, plus bans                        |
| Community Manager | Everything above, plus managing Bouncer's settings |

Bouncer already supports switching individual permissions on or off
for a role. Clearing an override puts that permission back to its usual
default. Changing these through Discord is still on the to-do list.

Bouncer uses your highest configured preset. Moving roles up and down
in Discord won't change which preset wins.

If several roles share that preset, you'll see all of them under
**Your permissions come from**. If any of them explicitly denies a
permission, that denial wins.

Bouncer remembers roles by their Discord ID. You can rename a role as
often as you fancy. Deleting it and creating another one with the same
name gives it a different ID. You'll still be able to see the old role's
saved permissions in `/settings`, but the new role won't inherit them.

### What happens when someone joins or leaves the team?

Give them the appropriate Discord role and Bouncer will recognise them
the next time they use a staff command.

If you take that role away, Bouncer checks what they've got left. Remove
all their configured staff roles and they'll lose access to staff commands.
There's no separate list of moderators to maintain and no need to restart
the bot.

### What about server administrators?

Being the server owner or an administrator lets you do the initial setup.
You'll still need a configured staff role to use staff commands afterwards.

Discord has its own settings for which commands people can see. We've
covered [hiding commands from ordinary members](CONTRIBUTING.md#hiding-commands-from-ordinary-members)
in the contributing guide.

## What we're planning

### Staff commands and settings

The plan is to keep Bouncer's commands staff-only for the time being.
Ordinary members should still see things like rule reminders in chat.
We might give everyone some toys to play with further down the line.

At the moment you can have a look around in `/settings`. We'd like to
let you do the following from there too.

- Add, change and remove staff role assignments.
- Change individual permissions for a role.
- Choose where moderation logs go.
- Configure the tags used in the moderation forum.
- Manage server rules and standard replies.

I'd quite like changing a channel to involve selecting a channel.

We also need a sensible way for the server owner to recover access if
someone accidentally deletes the role responsible for managing Bouncer.

### Rule reminders

Some of us like slash commands. Some of us have already got `!r1` committed
to muscle memory. We'd like to support both `/rule 1` and `!r1`.

We could post a rule for the whole channel or reply to a particular
message to get the author's attention. Sending a reminder on its own
wouldn't give anyone a formal warning.

### Moderation logs

We'd like to keep using a staff-only Discord forum, with one post per member.
The title would include their username and Discord ID. Bouncer would use the
ID to find their existing post, even if they've changed their name or the
post has been archived.

We've already got logs we'd quite like to keep. We should be able to carry
on adding notes by hand in the same posts.

### Log and Delete

Here's how I'd like this to work.

1. Right-click a message and select **Log and Delete**.
2. Give a reason and check what Bouncer is about to save.
3. Bouncer finds the member's forum post or creates one if needed.
4. It records who took the action, when, where and why, along with the
   relevant message content and any attachments that are appropriate to keep.
5. Once the log is saved, Bouncer deletes the original message and sends
   you a private link to the entry.

If saving the log fails, I'd like to know about it whilst the original
message is still there. If the deletion fails, Bouncer should tell us
that too.

This would apply to messages we deliberately select for logging. We have
no plans to keep a running copy of everyone's conversations. Before using
this on the community server, we'll need to agree what evidence is
appropriate to retain, who can see it and how long we keep it.

### Moderation actions

We'd like to handle warnings, timeouts, kicks and bans, with the relevant
history to hand when we're deciding what to do. Sometimes the sensible
thing is to have a word with someone or ask another Bouncer for a second
opinion. That call stays with us.

## Roadmap

Roughly where we're up to. The order will probably change as we go.

### Foundations

- [x] Discord connection, logging and shutdown
- [x] Slash command loading and registration
- [x] SQLite storage and database migrations
- [x] Automated tests, formatting, linting and pull request checks

### Permissions and configuration

- [x] Staff presets, role assignments and individual permission overrides
- [x] Match Discord roles and check access before running restricted commands
- [x] Restrict `/ping` to configured staff and require every command to declare its permissions
- [x] Interactive initial setup through `/setup`
- [x] Save staff role assignments and recognise membership changes without restarting
- [x] Prevent completed setups from being overwritten
- [x] Let staff inspect their own permissions with `/permissions`
- [x] View configured staff roles and their permissions in `/settings`
- [ ] Edit staff roles and individual permissions through Discord
- [ ] Configure moderation channels and forum tags through Discord
- [ ] Provide a way for the server owner to recover management access

### Moderation

- [ ] Rule reminders, including prefix commands and replies
- [ ] Find existing moderation logs and add entries to the right forum post
- [ ] Log and Delete from the message context menu
- [ ] Warnings, timeouts, kicks and bans
- [ ] Review moderation history and refer incidents to senior staff

### Hosting and testing

- [ ] Docker deployment with persistent storage
- [ ] Document deployment, backups and restoring the database
- [ ] Get the rest of the Bouncers to give it a go in our test server

## Finding your way around

Bouncer runs on Node.js 26. We use TypeScript, discord.js and Node's
built-in SQLite support. You don't need a separate database server.

| Where                                         | What's in there                                                                   |
| --------------------------------------------- | --------------------------------------------------------------------------------- |
| [Entry point](src/index.ts)                   | Starting Bouncer, connecting to Discord and shutting down                         |
| [Commands](src/commands)                      | Slash commands                                                                    |
| [Handlers](src/handlers)                      | Loading commands, checking access and running them                                |
| [User interfaces](src/ui)                     | Interactive menus, buttons, role selectors and shared panel styling               |
| [Permissions](src/permissions)                | Matching roles, applying presets and resolving overrides                          |
| [Database](src/database)                      | SQLite connection, migrations and functions for reading and writing settings      |
| [Configuration](src/config)                   | Reading environment variables                                                     |
| [Scripts](src/scripts)                        | Registering commands with Discord                                                 |
| [Types](src/types) and [utilities](src/utils) | Shared TypeScript definitions and helpers                                         |
| [Tests](tests)                                | Automated tests, including simulated Discord interactions and in-memory databases |

## Contributing

Fancy helping out with Bouncer?

A couple of the other Bouncers might be helping with the code too. You
don't have to be on the mod team to contribute, and you certainly don't
have to write code to tell me something's a pain to use.

If you're a fellow Bouncer and your suggestion involves anything we
shouldn't be discussing on GitHub, feel free to grab me in our staff chat.

Have a read through the [contributing guide](CONTRIBUTING.md) for instructions
on setting up your own test bot, adding commands and submitting changes.

Once you've installed the dependencies, `npm test` runs the tests without
a Discord token. Run `npm run check` before pushing. GitHub also tests
and builds Bouncer on both Windows and Linux. The contributing guide
covers [what runs on a pull request](CONTRIBUTING.md#automated-checks).

If you've spotted a bug, have an idea or found a considerably less stupid
way of doing something I've written, feel free to open an issue.
If it's a security issue, please [report it privately](SECURITY.md).

**Please remember this repository is public.** Use your own bot and a
separate test server. Keep tokens, private staff discussions, internal
documents and real moderation records out of commits, issues and pull
requests. Make up some members and incidents for tests and screenshots.
