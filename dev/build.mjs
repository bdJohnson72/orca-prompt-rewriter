// Orca gives an MCP server no path to its plugin's folder, so the server travels inside orca-plugin.json as `node -e` arguments.
//   node dev/build.mjs          writes src/ into orca-plugin.json
//   node dev/build.mjs --check  fails when orca-plugin.json does not match src/
import { readFileSync, writeFileSync } from 'node:fs'

const at = (path) => new URL(`../${path}`, import.meta.url)
const read = (path) => readFileSync(at(path), 'utf8').trim()

/** Manifest arguments are one line each: code lines are joined, line breaks in text become \n. */
const code = read('src/server.js').split('\n').map((line) => line.trim()).join(' ')
const text = (path) => read(path).replaceAll('\n', '\\n')
const args = ['-e', code, text('src/instructions.md'), text('src/rules.md')]

const before = readFileSync(at('orca-plugin.json'), 'utf8')
const manifest = JSON.parse(before)
manifest.contributes.mcpServers[0].args = args
const after = JSON.stringify(manifest, null, 2) + '\n'

if (!process.argv.includes('--check')) {
  writeFileSync(at('orca-plugin.json'), after)
} else if (before !== after) {
  console.error('orca-plugin.json does not match src/. Run: node dev/build.mjs')
  process.exit(1)
}
console.log(`code ${args[1].length}, instructions ${args[2].length}, rules ${args[3].length} characters (limit 4096 each)`)
