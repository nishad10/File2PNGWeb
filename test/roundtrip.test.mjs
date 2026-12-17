import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { test } from 'node:test'
import { decode } from 'fast-png'
import { fileToPng, imageSide, pngToFile, sha256Hex } from '../lib/file2png.mjs'

const sizes = [0, 1, 2, 3, 4, 5, 100, 1000, 4096, 65537, 1_000_000]

for (const size of sizes) {
  test(`round trip of ${size} random bytes`, async () => {
    const original = new Uint8Array(randomBytes(size))
    const stored = await fileToPng(original, 'sample.bin')

    assert.equal(stored.width, stored.height)
    assert.equal(stored.containerBytes, stored.width * stored.height * 3)
    assert.ok(stored.containerBytes >= stored.payloadBytes)

    const restored = await pngToFile(stored.png)
    assert.equal(restored.name, 'sample.bin')
    assert.equal(restored.verified, true)
    assert.equal(restored.sha256, await sha256Hex(original))
    assert.deepEqual(Buffer.from(restored.bytes), Buffer.from(original))
  })
}

test('files that end in zero bytes keep them', async () => {
  const original = new Uint8Array(500) // all zeros
  original[0] = 7
  const restored = await pngToFile((await fileToPng(original, 'zeros.bin')).png)
  assert.equal(restored.fileBytes, 500)
  assert.deepEqual(Buffer.from(restored.bytes), Buffer.from(original))
})

test('the pixels are the file bytes', async () => {
  const original = new TextEncoder().encode('Hello, PNG!')
  const { png } = await fileToPng(original, 'hello.txt')
  const image = decode(png)
  assert.equal(image.channels, 3)
  assert.equal(image.depth, 8)
  // first pixel is R='H' G='e' B='l'
  assert.deepEqual(Array.from(image.data.slice(0, 3)), [72, 101, 108])
})

test('image side follows floor(sqrt(bytes / 3)) + 1', () => {
  assert.equal(imageSide(0), 1)
  assert.equal(imageSide(3), 2)
  assert.equal(imageSide(27), 4)
  assert.equal(imageSide(300), 11)
})

test('a PNG without a trailer still gives its bytes back', async () => {
  const { encode } = await import('fast-png')
  const data = new Uint8Array(12)
  data.set([1, 2, 3, 4, 5])
  const png = encode({ width: 2, height: 2, data, depth: 8, channels: 3 })
  const restored = await pngToFile(png)
  assert.equal(restored.hasTrailer, false)
  assert.deepEqual(Array.from(restored.bytes), [1, 2, 3, 4, 5])
})

test('rejects something that is not a PNG', async () => {
  await assert.rejects(() => pngToFile(new Uint8Array([1, 2, 3, 4])))
})
