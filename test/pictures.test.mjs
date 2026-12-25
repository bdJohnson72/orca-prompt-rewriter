import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { manifest, read, root } from './manifest-server.mjs'

/** Width, height and bytes of a PNG or JPEG. */
function size(path) {
  const file = readFileSync(new URL(path, root))
  if (file.readUInt32BE(0) === 0x89504e47) return [file.readUInt32BE(16), file.readUInt32BE(20), file.length]
  assert.equal(file.readUInt16BE(0), 0xffd8, `${path} is a PNG or a JPEG`)
  let at = 2
  while (![0xc0, 0xc1, 0xc2].includes(file[at + 1])) at += 2 + file.readUInt16BE(at + 2)
  return [file.readUInt16BE(at + 7), file.readUInt16BE(at + 5), file.length]
}

test('the store pictures have the sizes the store asks for', () => {
  const { icon, cover, screenshots } = manifest()
  const [side, height, bytes] = size(icon)
  assert.ok(side === height && side >= 128 && bytes <= 256 * 1024, 'icon')
  for (const [{ path }, wide, tall, most] of [[cover, 800, 500, 1024], ...screenshots.map((shot) => [shot, 1280, 800, 1536])]) {
    const [w, h, weight] = size(path)
    assert.ok(w * 10 === h * 16 && w >= wide && h >= tall && weight <= most * 1024, `${path}: ${w} x ${h}, ${weight} bytes`)
  }
})

test('every picture is described, and says it is a drawing where it could pass for a photo of Orca', () => {
  const { cover, screenshots } = manifest()
  assert.ok(cover.alt)
  assert.ok(screenshots.length >= 2 && screenshots.every(({ alt, caption }) => alt && /drawn/i.test(caption)))
})

test('the pictures show replies from sessions with no plugin loaded, in the promised shape', () => {
  for (const { plugins, turns } of Object.values(JSON.parse(read('dev/pictures/exchanges.json')))) {
    assert.deepEqual(plugins, [])
    assert.match(turns[0].reply, /^NOTES\n0\. ask: [^]*\n\nPrompt rewrite for review, not sent yet:\n\n[^]+\n\nReply \+\+ to send it as written, or type your own prompt\.$/)
  }
})
