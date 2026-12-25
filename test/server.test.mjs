import assert from 'node:assert/strict'
import { test } from 'node:test'
import { request, talk } from './manifest-server.mjs'

test('an agent that connects gets the ++ instructions', async () => {
  const { code, err, messages } = await talk([
    request(1, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '0' } })
  ])
  assert.equal(err, '')
  assert.equal(code, 0)
  assert.equal(messages.length, 1)
  assert.equal(messages[0].id, 1)
  assert.equal(messages[0].result.protocolVersion, '2025-06-18')
  assert.match(messages[0].result.instructions, /`\+\+` marker/)
  assert.match(messages[0].result.instructions, /\n/)
})

test('the one tool carries the rewriter rules in its description, and returns the same text when called', async () => {
  const { messages } = await talk([
    request(1, 'tools/list'),
    request(2, 'tools/call', { name: 'rewrite_rules', arguments: {} })
  ])
  const [tool, ...others] = messages[0].result.tools
  assert.deepEqual(others, [])
  assert.equal(tool.name, 'rewrite_rules')
  assert.match(tool.description, /^You rewrite one prompt that a person is about to send to a coding agent\./m)
  assert.deepEqual(messages[1].result.content, [{ type: 'text', text: tool.description }])
})

test('it answers a ping, refuses an unknown method and stays silent on a notification', async () => {
  const { messages } = await talk([
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    request(1, 'ping'),
    request(2, 'server/discover'),
    request(3, 'constructor')
  ])
  assert.deepEqual(messages.map(({ id, result, error }) => [id, result ?? error.code]), [[1, {}], [2, -32601], [3, -32601]])
})

test('a line that is not JSON does not stop it', async () => {
  const { code, messages } = await talk(['not json', '', request(1, 'ping')])
  assert.equal(code, 0)
  assert.deepEqual(messages, [{ jsonrpc: '2.0', id: 1, result: {} }])
})

test('a request that arrives in two pieces is answered once', async () => {
  const { messages } = await talk([request('é-1', 'ping')], { split: true })
  assert.deepEqual(messages, [{ jsonrpc: '2.0', id: 'é-1', result: {} }])
})
