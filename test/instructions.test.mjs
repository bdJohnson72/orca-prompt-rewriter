import assert from 'node:assert/strict'
import { test } from 'node:test'
import { request, talk } from './manifest-server.mjs'
import { missingFrom } from './marker-rule.mjs'

// With tool search on, the instructions are all an agent holds when `++` arrives, so they must stand on their own.
const instructions = async () =>
  (await talk([request(1, 'initialize', { protocolVersion: '2025-06-18' })])).messages[0].result.instructions

test('the instructions alone hold the whole marker rule, the gate, whose message counts and where the rules are', async () => {
  assert.deepEqual(missingFrom(await instructions()), [])
})

test('that check goes red when any part is taken out', async () => {
  const text = await instructions()
  for (const [part, broken] of [
    ['space before a closing ++', text.replace('and the character before that `++` is whitespace', '')],
    ['space after an opening ++', text.replace('and the character after it is whitespace', '')],
    ['not c++ or i++', text.replace('`c++`, `i++`, ', '')],
    ['not mid-message', text.replace('a `++` mid-message, ', '')],
    ['not in code or quotes', text.replace('a `++` inside backticks, a code block or a quote', '')],
    ['four-word gate', text.replace('4 words or fewer', '3 words or fewer')],
    ['only a person', text.replace('Only a message the person typed to you in this conversation.', '')],
    ['not mail or briefs', text.replace('worker or dispatch briefs, ', '')],
    ['bare ++ runs the proposal', text.replace('act on it now, fully', 'think about it')],
    ['bare ++ with no proposal', text.replace('there is no rewrite to send', '')],
    ['where the rules are', text.replaceAll('`rewrite_rules`', 'other')]
  ]) {
    assert.notEqual(broken, text, `${part}: the text to break is there`)
    assert.deepEqual(missingFrom(broken), [part])
  }
})

test('the reply shape is the skill\'s, line for line', async () => {
  const text = await instructions()
  const shape = ['NOTES', '0. ask: ...', '0.5 orders: ...', '1. pro: ...', '2. raw: ...', '3. methods: ...', '4. proof: ...', '',
    'Prompt rewrite for review, not sent yet:', '', '<the rewritten prompt>', '', 'Reply ++ to send it as written, or type your own prompt.']
  assert.ok(text.includes('\n' + shape.join('\n') + '\n'))
})
