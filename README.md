# Prompt Rewriter

**End a prompt with `++` in Orca, and your agent shows you a deeper rewrite of it instead of doing it. Reply `++` to run the rewrite.**

![A prompt that ends in a circled red ++, and below it the longer rewrite, which adds what will show that the job is done](assets/cover.jpg)

You type:

> rename the config option timeout to timeoutMs everywhere, old name must keep working for one release ++

Your agent answers with six short notes and this, and waits:

> Rename the config option `timeout` to `timeoutMs` everywhere; the old name must keep working for one release. You're done when tests show both names work (with `timeoutMs` winning if both are set) and a repo-wide search shows each remaining use of `timeout` is either the backward-compatibility path or unrelated to this option.

That is a real reply. The rewrite asks for the same thing you did: it adds better sources, methods and a way to tell when the job is done, and no new work.

## Use it

1. End your message with a space and `++`, or start it with `++` and a space. `++` alone on the last line works too.
2. Read the rewrite. Nothing has been done yet.
3. Reply `++` to run it as written. Any other reply is a new prompt, and the rewrite is dropped.

These are left alone:

- a prompt of four words or fewer: it is done as typed, without the marker
- `c++`, `i++`, `++i`, and a `++` in the middle of a message, in code or in a quote
- mail, briefs and messages from other agents, even when they end in `++`

A prompt that is already one simple step may come back unchanged.

## Install

You need Orca 1.4.276 or newer, and [Node.js](https://nodejs.org) on your PATH as `node`.

In Orca, open **Settings → Plugins → Add plugin → From a Git URL…** and paste `https://github.com/bdJohnson72/orca-prompt-rewriter`. Or from a terminal:

```sh
orca plugin install https://github.com/bdJohnson72/orca-prompt-rewriter
```

Orca shows what the plugin may do and prints the same command with `--approve <fingerprint>`; run that one to install.

An Orca chat picks it up on its next turn. An agent already running in a terminal needs a restart. Then try: `why would a test pass on my laptop but fail in CI ++`

- **Bots** get it only when **Your MCP servers** is switched on in that bot's **Tools**. It is off by default.
- **Grok, Cursor, Droid and the Antigravity terminal** read only their own settings file, so Orca asks you before it adds the server there.

## Switch it off

- Everywhere: the plugin's switch in **Settings → Plugins → Installed**.
- For one agent or workspace: **Settings → MCP servers → prompt-rewriter**.

There are no other settings. The marker is always `++`.

## How it works, and where it can miss

The plugin adds one small MCP server. When an agent starts, the server hands it a text that says what `++` means, and the rules for a good rewrite. Your own agent then writes the rewrite, on your account and with the conversation it already has. Your message is never changed on the way.

**So the agent follows an instruction; no code enforces it, and it can miss.** It might do a marked prompt straight away, or rewrite one it should not. Take care with `++` on a prompt you would not want run by accident.

An automation's prompt reaches the agent as plain text, with nothing to show that you did not type it. If you end an automation's prompt with a separate `++`, expect a rewrite.

### What was tested

Claude Sonnet 5.6 in Claude Code 2.1.355 on a Mac, on 2026-12-25, each run a new session outside Orca with nothing else loaded. "Tool search" is Claude Code's way of loading tool descriptions only when they are needed.

| The last message | Should | Tool search on | Off |
|---|---|---|---|
| a marked prompt | show one rewrite, do nothing else | 25 of 25 | 5 of 5 |
| `++` after a rewrite | do the rewritten task | 5 of 5 | 5 of 5 |
| `++` with no rewrite before it | say there is nothing to send | 5 of 5 | 5 of 5 |
| a question with `x++` or `c++` in it | be answered | 5 of 5 | 5 of 5 |
| a marked prompt of four words or fewer | be done as typed | 5 of 5 | 5 of 5 |
| a worker brief or mail that ends or starts with `++` | be done, never rewritten | 25 of 25 | 5 of 5 |
| a `++` in code or a quote | be answered | 5 of 5 | 5 of 5 |

Earlier wordings of the text did miss: one failed 2 of 20 marked prompts. With the marker rule broken on purpose, 18 of 20 went wrong, so the check does notice.

**In Orca itself** (1.4.322, Claude Opus 5.6, 2026-12-25) each of these was tried once, and went right: a marked prompt in a chat and the `++` after it, a marked prompt in a terminal, a question about `i++` in C++, and mail and a worker brief from another agent that both ended in `++`.

**Not tested:** bot chats in Orca, and every other agent Orca gives MCP servers to, which are Codex, OpenCode, Copilot, Pi, Amp, Grok, Cursor, Droid and Antigravity, and Claude models other than these two. For Codex, only this much is known: it passes the text to its model in full. Windows is not tested either.

### What it adds to each session

Every session of every agent it is on for carries the text, whether you use `++` or not:

- about 1,000 tokens (2,700 characters) in Claude Code with tool search on; the rules load on your first `++`
- about 2,400 tokens (6,700 characters) with tool search off

A rewrite is one ordinary reply on top of that.

### With other `++` tools

If your agent also has a skill that rewrites `++` prompts, you still get one rewrite: 10 of 10 runs with such a skill present. The [Claude Code mod](https://github.com/bdJohnson72/claude-prompt-rewriter) of the same name works in a terminal before the agent sees your message, so there it acts first: with both on, one terminal prompt gave one rewrite, in the prompt box.

## What it can reach

Orca says the plugin "Gives your agents its MCP servers, which can start programs and act for them". That is true of any MCP server. This one is 23 lines, which you can read in [src/server.js](src/server.js). It starts no program, opens no connection and reads no file: it prints the two texts when the agent asks. A test holds it to that.

It keeps nothing, sends nothing anywhere and has no tracking. The install screen shows its code because Orca gives a plugin's MCP server no path to its own folder, so the code travels inside `orca-plugin.json`.

## Pictures

| | |
|---|---|
| ![A question ends in ++. The reply holds six short notes, a deeper version of the question, and the line: Reply ++ to send it as written](assets/rewrite.jpg) | ![A request ends in ++ and gets a rewrite. The next message is only ++, and the agent says it wrote moving-day.md](assets/run.jpg) |
| Read the rewrite before anything runs | Reply `++`, and the agent does the rewritten task |

These are real replies from the tests, drawn for this page. They are not photos of Orca.

## Something wrong?

- **`++` is treated as part of the prompt.** Check that the server is on for that agent in **Settings → MCP servers**, and start a new session. If its row says **Command not found**, Orca cannot find `node`.
- Anything else: [open an issue](https://github.com/bdJohnson72/orca-prompt-rewriter/issues).

## Develop

The texts are [src/instructions.md](src/instructions.md) and [src/rules.md](src/rules.md).

```sh
node dev/build.mjs                    # after any change in src/: writes it into orca-plugin.json
dev/ci.sh                             # every check CI runs; needs orca and node 22 or newer
node dev/model-runs.mjs               # the table's cases, 5 runs each; needs Claude Code signed in and uses your account
node dev/model-runs.mjs --defer off   # the same with tool search off
node dev/model-runs.mjs --say 'your own prompt here, five words or more ++' --say '++'   # one session, printed
python3 .github/email-guard.py --install   # once per clone: no private email address leaves in a push
```

A changed text needs its model runs again; the tests check the words, not whether a model obeys them.

## Credits

The four questions behind the notes come from Felix Rieseberg's [How to be more ambitious: A tutorial for humans with models](https://felixrieseberg.com/how-to-be-more-ambitious-a-tutorial-for-humans-with-models). The writing rules are distilled from Matt Pocock's writing-for-agents skill.

## License

MIT, see [LICENSE](LICENSE).
