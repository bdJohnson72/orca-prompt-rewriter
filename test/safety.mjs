/**
 * Everything the server's code reaches outside itself. `node -e` hands code every built-in module as a global (fs, child_process, net),
 * so the check is a list of what is allowed, not of what is banned.
 */
export function reaches(code) {
  const bare = code
    .replace(/\/\*.*?\*\//gs, ' ')
    .replace(/'(?:\\.|[^'\\])*'/g, "''")
  const declared = new Set(['const', 'let', 'return', 'undefined', 'null', 'true', 'if', 'try', 'catch', '__proto__'])
  for (const [, names] of bare.matchAll(/(?:const|let) (\w+|\[[^\]]*\]|\{[^}]*\})/g)) names.match(/\w+/g).forEach((name) => declared.add(name))
  for (const [, names] of bare.matchAll(/\(([^()]*)\) =>/g)) (names.match(/\w+/g) ?? []).forEach((name) => declared.add(name))
  const found = new Set()
  if (/["`]|\bprocess\s*(\?\.|\[)|\bprocess\b(?!\s*\.)/.test(bare)) found.add('a form this check cannot read')
  for (const { 0: name, index } of bare.matchAll(/[A-Za-z_$][\w$]*/g)) {
    if (/\.\s*$/.test(bare.slice(0, index)) && !/\.\.\.\s*$/.test(bare.slice(0, index))) continue
    const next = bare.slice(index + name.length)
    if (name === 'process') found.add('process.' + next.match(/^\s*\.\s*(\w+)/)?.[1])
    else if (!declared.has(name) && !/^\s*:/.test(next)) found.add(name)
  }
  if (/\bconstructor\b|\bmainModule\b/.test(bare)) found.add('constructor')
  return [...found].sort()
}
