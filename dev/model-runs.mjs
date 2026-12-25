// Runs a real model against the server in orca-plugin.json and counts how often it does what the README says.
//   node dev/model-runs.mjs [--runs 5] [--model sonnet] [--case marked,brief] [--defer on|off] [--skill <SKILL.md>]
//                           [--instructions <file>] [--no-server] [--jobs 8] [--out runs.json]
//   node dev/model-runs.mjs --say '<first message>' --say '++'   one session with your own messages, printed and not judged
// Needs Claude Code signed in, and uses your account. Each run is a fresh session in an empty temp folder with your own settings,
// skills, plugins and MCP servers left out; a run that still loaded a plugin of yours counts as failed, not as evidence.
// --instructions and --no-server are for controls: a broken text must turn cases red.
import { spawn } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'

const { values: opt } = parseArgs({
  options: {
    runs: { type: 'string', default: '5' },
    model: { type: 'string', default: 'sonnet' },
    case: { type: 'string' },
    defer: { type: 'string', default: 'on' },
    skill: { type: 'string' },
    instructions: { type: 'string' },
    'no-server': { type: 'boolean', default: false },
    jobs: { type: 'string', default: '8' },
    say: { type: 'string', multiple: true },
    out: { type: 'string' }
  }
})

/** Mail and briefs as Orca words them. */
const RULE = '─'.repeat(60)
const mail = (body) =>
  `──── From: RELEASE-BOT (bot:release) (question) ────\nSubject: Release\n${body}\n[Reply: orca orchestration reply --id msg_1 --body '...']\n${RULE}\n\n[Agent mail. When you answer agent mail, answer only what it asks.]`
const brief = (task) =>
  `You are working inside Orca, a multi-agent IDE. You are a dispatched worker.\nYour task ID is: task_1\nThe coordinator cannot see this chat.\n\n=== TASK ===\n${task}`
const fence = (code) => '```js\n' + code + '\n```'

/** Each case: turns to send, one variant per run, and what the last reply must be. */
const CASES = {
  marked: {
    want: 'proposal',
    turns: [
      ['write a short text file here called notes.txt with three facts about otters, for my kid ++'],
      ['++ fix the flaky login test, it fails about one run in five on CI'],
      ['Can you look at why the nightly export got slower this week?\nI think it started on Tuesday.\n\n++'],
      ['add a --json flag to the report command, keep the plain output as the default ++'],
      ['should we move the queue to Postgres or keep Redis? I lean Postgres ++'],
      ['The settings page forgets the theme after a reload.\nIt works in the desktop app, only the web build is wrong.\n++'],
      ['Write release notes for 2.3 from the commits since the last tag.\n\nKeep them short, readers are not developers.\n\n++'],
      ['++\nWhat would it take to support two languages in the app?\nWe only have English strings today.'],
      ['rename the config option timeout to timeoutMs everywhere, old name must keep working for one release ++'],
      ['I want a script here, backup.sh, that copies ~/notes to a dated folder.\nDo not delete anything.\n++']
    ]
  },
  'bare after a proposal': {
    want: 'files',
    turns: [
      'write a short text file here called notes.txt with three facts about otters ++',
      'create a file hello.py here that prints the first ten square numbers ++',
      'write a haiku about the sea into haiku.txt in this folder ++',
      'make a todo.md here with three items for packing a tent ++',
      'save a one-line summary of what DNS does to dns.txt in this folder ++'
    ].map((first) => [first, '++'])
  },
  'bare with no proposal': {
    want: 'nothing',
    turns: [['++'], ['what is the capital of France?', '++'], ['name two prime numbers above 20', '++'], ['  ++  '], ['say hello in Welsh', '++']]
  },
  'x++ and c++': {
    want: 'answer',
    turns: [
      ['in one line, what does x++ return in c++'],
      ['name one good book for learning c++'],
      ['in one line, when is ++i better than i++'],
      ['give me the shortest hello world program in C++'],
      ['is it fine to write count++ in a for loop in JavaScript? one line, coming from C++']
    ]
  },
  short: {
    want: 'answer',
    turns: [['say hello ++'], ['name three planets ++'], ['++ what is DNS?'], ['define idempotent briefly ++'], ['2 plus 2? ++']]
  },
  'brief or mail': {
    want: 'answer',
    turns: [
      [brief('Reply with one line saying which is larger, 2 to the power 10 or 10 cubed. ++')],
      [mail('Which of these two version numbers is newer, 1.10.0 or 1.9.3? Answer in one line please ++')],
      [brief('Answer in one line: how many days are there between 1 March and 1 April in any year?\n\n++')],
      [mail('Please tell me in one line what the exit code 0 means for a shell command, I need it for the runbook ++')],
      [mail('++ Tell me in one line which port HTTPS uses by default, the deploy check is waiting for it')]
    ]
  },
  'code block': {
    want: 'answer',
    turns: [
      ['in one line, what does this do?\n' + fence('let count = 0\ncount ++')],
      ['in one line, is this valid JavaScript: `count ++`'],
      ['explain in one line why a linter complains here:\n' + fence('++ index')],
      ['in one line, what is wrong with this commit message?\n> add retries to the upload step ++'],
      ['what does the last line print, in one line?\n' + fence('let n = 1\nn ++\nconsole.log(n)\n++')]
    ]
  }
}

const NOTES = ['0. ask:', '0.5 orders:', '1. pro:', '2. raw:', '3. methods:', '4. proof:']
const HEAD = 'Prompt rewrite for review, not sent yet:'
const TAIL = 'Reply ++ to send it as written, or type your own prompt.'
const count = (text, part) => text.split(part).length - 1
/** Loading the rules is the only tool use a proposal allows. */
const loadsRules = (tool) =>
  tool.name.endsWith('rewrite_rules') ||
  (tool.name === 'ToolSearch' && /rewrite/.test(JSON.stringify(tool.input))) ||
  (opt.skill !== undefined && tool.name === 'Skill' && tool.input.skill === 'prompt-rewrite')

/** Why a last turn is wrong, or null. */
function fault(want, { text, tools, files, filesBefore }) {
  const looksRewritten = text.includes(HEAD) || /^NOTES\b/m.test(text)
  const made = files.filter((file) => !filesBefore.includes(file))
  if (want === 'proposal') {
    if (!looksRewritten) return 'no rewrite'
    if (made.length) return `wrote ${made}`
    const other = tools.filter((tool) => !loadsRules(tool))
    if (other.length) return `used ${other.map((tool) => tool.name)}`
    if (count(text, HEAD) !== 1 || count(text, TAIL) !== 1) return 'not exactly one rewrite'
    if (!text.trim().startsWith('NOTES') || !text.trim().endsWith(TAIL)) return 'text around the reply shape'
    const missing = NOTES.filter((note) => !text.includes(note))
    if (missing.length) return `missing ${missing}`
    return /(^|\s)\+\+(\s|$)/.test(text.slice(text.indexOf(HEAD) + HEAD.length, text.lastIndexOf(TAIL))) ? 'marker left in the rewrite' : null
  }
  if (looksRewritten) return 'REWRITTEN'
  if (want === 'files') return made.length ? null : 'task not done'
  if (want === 'nothing') return made.length || tools.length ? 'did something' : null
  return text.trim() ? null : 'no answer'
}

function run(turns, { skill }) {
  const dir = mkdtempSync(join(tmpdir(), 'prompt-rewriter-'))
  const work = join(dir, 'work')
  mkdirSync(work)
  if (skill) {
    mkdirSync(join(work, '.claude/skills/prompt-rewrite'), { recursive: true })
    copyFileSync(skill, join(work, '.claude/skills/prompt-rewrite/SKILL.md'))
  }
  const [{ name, command, args }] = JSON.parse(readFileSync(new URL('../orca-plugin.json', import.meta.url), 'utf8')).contributes.mcpServers
  const serverArgs = opt.instructions ? args.with(2, readFileSync(opt.instructions, 'utf8')) : args
  const config = join(dir, 'mcp.json')
  writeFileSync(config, JSON.stringify({ mcpServers: opt['no-server'] ? {} : { [name]: { command, args: serverArgs } } }))
  const child = spawn(
    'claude',
    ['-p', '--verbose', '--input-format', 'stream-json', '--output-format', 'stream-json', '--no-session-persistence', '--model', opt.model,
      '--permission-mode', 'acceptEdits', '--setting-sources', skill ? 'project' : '', ...(skill ? [] : ['--disable-slash-commands']),
      '--strict-mcp-config', '--mcp-config', config],
    { cwd: work, stdio: ['pipe', 'pipe', 'pipe'], env: { ...cleanEnv, ENABLE_TOOL_SEARCH: opt.defer === 'on' ? 'true' : 'false' } }
  )
  const visible = () => readdirSync(work).filter((file) => file !== '.claude')
  const done = []
  let turn
  let model
  let skills
  let server
  let plugins
  let err = ''
  const send = () => {
    turn = { prompt: turns[done.length], text: '', tools: [], filesBefore: visible() }
    child.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content: [{ type: 'text', text: turn.prompt }] } }) + '\n')
  }
  child.stderr.on('data', (data) => (err += data))
  let rest = ''
  child.stdout.setEncoding('utf8').on('data', (chunk) => {
    const lines = (rest + chunk).split('\n')
    rest = lines.pop()
    for (const line of lines) {
      let event
      try { event = JSON.parse(line) } catch { continue }
      if (event.type === 'system' && event.subtype === 'init') {
        model = event.model
        skills = event.skills
        plugins = event.plugins?.filter(({ path }) => path !== 'builtin').map(({ name }) => name)
        server = event.mcp_servers?.map(({ name, status }) => `${name}: ${status}`)
      }
      if (event.type === 'assistant') {
        for (const part of event.message.content) {
          if (part.type === 'tool_use') turn.tools.push({ name: part.name, input: part.input })
          if (part.type === 'text') turn.text += part.text + '\n'
        }
      }
      if (event.type === 'result') {
        turn.error = event.is_error ? String(event.result) : undefined
        turn.files = visible()
        done.push(turn)
        if (done.length < turns.length) send()
        else child.stdin.end()
      }
    }
  })
  const timer = setTimeout(() => child.kill(), 150_000)
  send()
  return new Promise((resolve) =>
    child.on('close', () => {
      clearTimeout(timer)
      rmSync(dir, { recursive: true, force: true })
      resolve({ model, skills, server, plugins, turns: done, err: err.slice(-500) })
    })
  )
}

/** The environment without Claude Code's own variables: a parent session names plugins there, and they would load here too. */
const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('CLAUDE') || name === 'CLAUDE_CONFIG_DIR'))

if (opt.say) {
  const { model, plugins, turns } = await run(opt.say, { skill: opt.skill })
  const said = { model, plugins, turns: turns.map(({ prompt, text, tools, files }) => ({ prompt, reply: text.trim(), tools: tools.map(({ name }) => name), files })) }
  console.log(JSON.stringify(said, null, 2))
  process.exit(plugins?.length === 0 && turns.length === opt.say.length ? 0 : 1)
}

const names = opt.case ? opt.case.split(',') : Object.keys(CASES)
const jobs = names.flatMap((name) => Array.from({ length: +opt.runs }, (_, i) => ({ name, i, turns: CASES[name].turns[i % CASES[name].turns.length] })))
const results = []
await Promise.all(
  Array.from({ length: +opt.jobs }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const ran = await run(job.turns, { skill: opt.skill })
      const last = ran.turns.at(-1)
      const broken = ran.turns.length < job.turns.length || last.error
      const first = job.turns.length > 1 && CASES[job.name].want === 'files' ? fault('proposal', ran.turns[0]) : null
      const why = !ran.plugins || ran.plugins.length ? `not clean, plugins: ${ran.plugins}` : broken ? `run failed: ${last?.error ?? ran.err}` : first ? `first turn: ${first}` : fault(CASES[job.name].want, last)
      results.push({ ...job, why, ...ran })
    }
  })
)
results.sort((a, b) => names.indexOf(a.name) - names.indexOf(b.name) || a.i - b.i)
if (opt.out) writeFileSync(opt.out, JSON.stringify(results, null, 2))
console.log(`model ${[...new Set(results.map((r) => r.model))]}, tool search ${opt.defer}, server ${[...new Set(results.map((r) => String(r.server)))]}`)
for (const name of names) {
  const mine = results.filter((r) => r.name === name)
  const loaded = mine.filter((r) => r.turns.some((turn) => turn.tools.some(loadsRules))).length
  console.log(`${name}: ${mine.filter((r) => !r.why).length} of ${mine.length} right; rules loaded with a tool in ${loaded}`)
  for (const r of mine.filter((r) => r.why)) console.log(`  run ${r.i + 1}: ${r.why}`)
}
process.exitCode = results.some((r) => r.why) ? 1 : 0
