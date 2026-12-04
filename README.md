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

We'd also like to be able to change the bot's settings from Discord.
If we move our logs to another channel, nobody should have to wait for
whoever wrote that bit of the bot to wake up.

## What works at the moment?

If you've got a configured staff role, you can run
[`/ping`](src/commands/general/ping.ts) and Bouncer will respond with `Pong!`.

Groundbreaking stuff, I know.

If you've just set Bouncer up, it'll probably tell you that you don't have
permission to use it. This is intentional. We've managed to make a moderation
bot that currently won't let us use our own commands until we configure
some staff roles.

That's next on the list :D

Most of the work so far has gone into loading commands, storing settings
and working out who's allowed to do what. We can already test those bits
together without connecting to Discord.

### How staff permissions work

Bouncer matches Discord role IDs to presets stored for that server. You
can rename a Discord role without having to set it up again.

| Preset            | Default permissions                                |
| ----------------- | -------------------------------------------------- |
| Moderator         | Send rule reminders and log moderation actions     |
| Senior Moderator  | Everything above, plus bans                        |
| Community Manager | Everything above, plus managing Bouncer's settings |

These are the current defaults in the [permissions code](src/permissions/access.ts).
The commands that use them are still on the [roadmap](#roadmap).

You can override individual permissions for a role. Clearing an override
puts that permission back to its usual default.

For example, a Senior Bouncer might still have their regular Bouncer role.
In that case, only the senior preset and its overrides count. If several
roles share the highest preset and one explicitly denies a permission,
that denial wins.

When someone uses a restricted command, Bouncer reads the latest settings
from SQLite. If we change an override, it takes effect on the next command.
If Bouncer can't check someone's access, the command won't run.

A fresh installation has no staff roles configured. We've got the
[database functions](src/database/repositories/staff-roles.ts) for setting
them up, but we're still working on doing that from Discord.

## What we're planning

### Staff commands and settings

The plan is to keep Bouncer's commands staff-only for the time being.
Ordinary members should still see things like rule reminders in chat.
We might give everyone some toys to play with further down the line.

Each of us should be able to check our own access privately with
`/permissions`. Those of us with access to the settings should be able to
assign presets, change individual permissions and choose where logs go.

I'd quite like changing a channel to involve selecting a channel.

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
- [ ] Let staff inspect their own permissions
- [ ] Set up the first management role
- [ ] Manage roles, permissions and server settings from Discord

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
a Discord token. `npm run check` runs the same checks as
[GitHub Actions](.github/workflows/ci.yml), including Prettier, ESLint,
TypeScript, the tests and a build.

If you've spotted a bug, have an idea or found a considerably less stupid
way of doing something I've written, feel free to open an issue.

**Please remember this repository is public.** Use your own bot and a
separate test server. Keep tokens, private staff discussions, internal
documents and real moderation records out of commits, issues and pull
requests. Make up some members and incidents for tests and screenshots.
