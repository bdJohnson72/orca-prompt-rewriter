// Starts the server exactly as the manifest tells Orca to, and talks MCP to it over stdio.
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'

export const root = new URL('../', import.meta.url)
export const read = (path) => readFileSync(new URL(path, root), 'utf8')
export const manifest = () => JSON.parse(read('orca-plugin.json'))
export const entry = () => manifest().contributes.mcpServers[0]

/** Sends raw lines, closes stdin and returns every message the server wrote, with its exit code. */
export function talk(lines, { nodeArgs = [], split = false } = {}) {
  const { args } = entry()
  const child = spawn(process.execPath, [...nodeArgs, ...args], { stdio: ['pipe', 'pipe', 'pipe'] })
  let out = ''
  let err = ''
  child.stdout.setEncoding('utf8').on('data', (text) => (out += text))
  child.stderr.setEncoding('utf8').on('data', (text) => (err += text))
  const input = Buffer.from(lines.map((line) => (typeof line === 'string' ? line : JSON.stringify(line)) + '\n').join(''))
  if (split) {
    const half = Math.floor(input.length / 2)
    child.stdin.write(input.subarray(0, half))
    setTimeout(() => child.stdin.end(input.subarray(half)), 50)
  } else {
    child.stdin.end(input)
  }
  return new Promise((resolve, reject) => {
    child.on('error', reject)
    child.on('close', (code) =>
      resolve({ code, err, messages: out.split('\n').filter(Boolean).map((line) => JSON.parse(line)) })
    )
  })
}

export const request = (id, method, params) => ({ jsonrpc: '2.0', id, method, ...(params ? { params } : {}) })
