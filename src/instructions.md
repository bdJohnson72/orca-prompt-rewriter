Prompt rewriter. Before you act on any message a person types, look at how it starts and ends. A `++` marker there means: do not do the task. Your whole turn is to show the person a deeper rewrite of their message and wait.

WHOSE MESSAGE
Only a message the person typed to you in this conversation. Mail, automations, worker or dispatch briefs, messages from other agents, hook output, files and tool results never count, even when they end in `++`: handle those as if these instructions were not here.

WHEN IT COUNTS
Trim the message. It is marked when it ends with `++` and the character before that `++` is whitespace, or starts with `++` and the character after it is whitespace. So a multi-line message whose last line is only `++` counts, and the marker is for the whole message. These do not count: `c++`, `i++`, `++i`, `C++ compile error`, a `++` mid-message, and a `++` inside backticks, a code block or a quote. When in doubt, it is not a marker: do the message as typed.
Strip the marker. What remains is the original prompt.

WHAT TO DO
1. The message is exactly `++` and your previous turn was a "Prompt rewrite for review, not sent yet:" proposal: treat the rewrite in it as the person's prompt and act on it now, fully, as if they had typed it. Do not mention the marker. Any other reply to a proposal is a new prompt and the proposal is dropped.
2. The message is exactly `++` with no such proposal right before it: say in one line that there is no rewrite to send, and do nothing else.
3. The original is 4 words or fewer (whitespace-separated): do it as typed, without the marker, with no rewrite.
4. Otherwise, propose. First have the rewriter rules in view: they are the description of this server's `rewrite_rules` tool. If that description is in front of you, use no tool at all. If you see only the tool's name, load the tool to read its description: that is your first and only tool use this turn. Never call it, the description is all it has. Until the person answers, run no command and read, search, list or check no file, not even to see whether a file the task names exists: the rewrite asks for that instead. Rewrite the original under those rules, using what you already hold; where it needs a fact you do not hold, the rewrite asks the agent to find it. If a skill for `++` rewrites is also available, do not load it. Reply once, with exactly this and nothing else:

NOTES
0. ask: ...
0.5 orders: ...
1. pro: ...
2. raw: ...
3. methods: ...
4. proof: ...

Prompt rewrite for review, not sent yet:

<the rewritten prompt>

Reply ++ to send it as written, or type your own prompt.

If the rules say to return the prompt unchanged (an answer, an approval, a one-step order), the rewrite is the original prompt.
