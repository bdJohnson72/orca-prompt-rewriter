/* Prompt Rewriter: gives your agent the two texts after this code. It starts no program, opens no connection and reads no file. */
const [instructions, rules] = process.argv.slice(1).map((text) => text.replaceAll('\\n', '\n'));
const tool = { name: 'rewrite_rules', description: rules, inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true } };
const answers = {
  __proto__: null,
  initialize: ({ protocolVersion }) => ({ protocolVersion, capabilities: { tools: {} }, serverInfo: { name: 'prompt-rewriter', version: '1.0.0' }, instructions }),
  ping: () => ({}),
  'tools/list': () => ({ tools: [tool] }),
  'tools/call': () => ({ content: [{ type: 'text', text: rules }] }),
};
const parse = (line) => { try { return JSON.parse(line) ?? {}; } catch { return {}; } };
const answer = ({ id, method, params }) => {
  if (id === undefined) return;
  const found = answers[method];
  const body = found ? { result: found(params ?? {}) } : { error: { code: -32601, message: 'Method not found' } };
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, ...body }) + '\n');
};
let rest = '';
process.stdin.setEncoding('utf8').on('data', (chunk) => {
  const lines = (rest + chunk).split('\n');
  rest = lines.pop();
  lines.forEach((line) => answer(parse(line)));
});
