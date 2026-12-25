/** The parts the instructions must hold, each by the words that carry it. */
const PARTS = {
  'space before a closing ++': /ends with `\+\+` and the character before that `\+\+` is whitespace/,
  'space after an opening ++': /starts with `\+\+` and the character after it is whitespace/,
  'not c++ or i++': /do not count: `c\+\+`, `i\+\+`/,
  'not mid-message': /a `\+\+` mid-message/,
  'not in code or quotes': /inside backticks, a code block or a quote/,
  'four-word gate': /4 words or fewer[^\n]*do it as typed/,
  'only a person': /Only a message the person typed to you/,
  'not mail or briefs': /Mail, automations, worker or dispatch briefs[^\n]*never count/,
  'bare ++ runs the proposal': /exactly `\+\+` and your previous turn was[^\n]*act on it now, fully/,
  'bare ++ with no proposal': /exactly `\+\+` with no such proposal[^\n]*there is no rewrite to send/,
  'where the rules are': /this server's `rewrite_rules` tool/
}
export const missingFrom = (text) => Object.keys(PARTS).filter((part) => !PARTS[part].test(text))
