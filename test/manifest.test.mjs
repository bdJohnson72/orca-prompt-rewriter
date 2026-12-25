import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { entry, manifest, read, request, root, talk } from './manifest-server.mjs'
import { reaches } from './safety.mjs'

const code = () => entry().args[1]

test('orca-plugin.json carries what src/ says', () => {
  execFileSync(process.execPath, [fileURLToPath(new URL('dev/build.mjs', root)), '--check'], { stdio: 'pipe' })
})

test('the plugin asks for the least that works: one local server, no capability, no worker', () => {
  const { execution, capabilities, main, contributes } = manifest()
  assert.deepEqual({ execution, capabilities, main }, { execution: 'declarative', capabilities: undefined, main: undefined })
  assert.deepEqual(Object.keys(contributes), ['mcpServers'])
  assert.equal(contributes.mcpServers.length, 1)
  assert.deepEqual(Object.keys(entry()).sort(), ['args', 'command', 'name'])
  assert.equal(entry().command, 'node')
  assert.equal(entry().args[0], '-e')
})

test('the server reaches nothing but its arguments, stdin, stdout and JSON', () => {
  assert.deepEqual(reaches(code()), ['JSON', 'process.argv', 'process.stdin', 'process.stdout'])
})

test('that check sees a program, a connection or a file read when one is added', () => {
  for (const [added, name] of [
    ["child_process.execSync('ls');", 'child_process'],
    ["fetch('https://example.com');", 'fetch'],
    ["fs.readFileSync('/etc/hosts');", 'fs'],
    ["require('node:net');", 'require'],
    ["import('node:fs');", 'import'],
    ["process.getBuiltinModule('fs');", 'process.getBuiltinModule'],
    ["process['binding']('fs');", 'a form this check cannot read'],
    ["const p = process;", 'a form this check cannot read'],
    ["answer.constructor('return 1')();", 'constructor']
  ]) assert.ok(reaches(code() + ' ' + added).includes(name), added)
})

test('the server answers with files, programs and workers switched off in node', async () => {
  const flag = process.allowedNodeEnvironmentFlags.has('--permission') ? '--permission' : '--experimental-permission'
  const { code: exit, messages } = await talk([request(1, 'tools/list')], { nodeArgs: [flag] })
  assert.equal(exit, 0)
  assert.equal(messages[0].result.tools[0].name, 'rewrite_rules')
})

test('the code stays short, and its first words on the install screen say what it does', () => {
  assert.ok(code().length < 1500, `${code().length} characters`)
  assert.match(code(), /^\/\* Prompt Rewriter: .* It starts no program, opens no connection and reads no file\. \*\//)
})

test('Claude Code cuts a text at 4096 characters, so neither text is longer', async () => {
  const { messages } = await talk([request(1, 'initialize', { protocolVersion: '2025-06-18' }), request(2, 'tools/list')])
  assert.ok(messages[0].result.instructions.length <= 4096)
  assert.ok(messages[1].result.tools[0].description.length <= 4096)
})

test('the versions agree', async () => {
  const { messages } = await talk([request(1, 'initialize', { protocolVersion: '2025-06-18' })])
  assert.equal(messages[0].result.serverInfo.version, manifest().version)
  assert.match(read('CHANGELOG.md'), new RegExp(`^## ${manifest().version.replaceAll('.', '\\.')}\\b`, 'm'))
})

test('the rewriter rules are the original ones, word for word', () => {
  const rules = read('src/rules.md').trim()
  const original = rules.slice(rules.indexOf('You rewrite one prompt'))
  assert.equal(createHash('sha256').update(original).digest('hex'), '25923b927b32435687c9857648ec81b8e2d6a1e7a2e49106a92937b158b8d76c')
})
