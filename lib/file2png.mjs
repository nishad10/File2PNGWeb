// File <-> PNG conversion. Runs in the browser and in Node (for the tests).
//
// The container layout is the same one the file2png shell script uses
// (https://github.com/nishad10/File2PNG), so images made by either one can be
// restored by the other:
//
//   [ file bytes ][ text trailer with size, name, sha256 ][ zero padding ]
//
// Those bytes are then read three at a time as the R, G and B of each pixel
// of a square 8-bit RGB image.

import { decode, encode } from 'fast-png'

export const VERSION = '0.1'
export const BYTES_PER_PIXEL = 3 // 8-bit depth * 3 channels / 8
export const MAX_FILE_BYTES = 100 * 1024 * 1024

const UTIL_LINE =
  '###UTIL:  Decode: https://github.com/nishad10/file2png#readme  :LITU###'

const textEncoder = new TextEncoder()
const textDecoder = new TextDecoder()

const toHex = (buffer) =>
  Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')

export async function sha256Hex(bytes) {
  return toHex(await globalThis.crypto.subtle.digest('SHA-256', bytes))
}

// Side of the square image for a payload of `payloadBytes` bytes.
// Same maths as the shell script: pixels = bytes / 3, side = floor(sqrt(pixels)) + 1
export function imageSide(payloadBytes) {
  const pixels = Math.floor(payloadBytes / BYTES_PER_PIXEL)
  let side = Math.floor(Math.sqrt(pixels))
  while (side * side > pixels) side--
  while ((side + 1) * (side + 1) <= pixels) side++
  return side + 1
}

function buildTrailer(size, name, sha) {
  return (
    '\n' +
    `###SIZE: ${size} :EZIS###\n` +
    `###NAME: ${name} :ENAM###\n` +
    `###SHA256: ${sha} :652AHS###\n` +
    `###VERSION: ${VERSION} :NOISREV###\n` +
    `${UTIL_LINE}\n`
  )
}

// file bytes -> PNG bytes
export async function fileToPng(fileBytes, fileName) {
  const bytes =
    fileBytes instanceof Uint8Array ? fileBytes : new Uint8Array(fileBytes)
  if (bytes.length > MAX_FILE_BYTES) {
    throw new Error('File is too large to convert in the browser (limit 100 MB).')
  }
  const name = String(fileName || 'file').replace(/[\r\n]/g, ' ')
  const sha256 = await sha256Hex(bytes)
  const trailer = textEncoder.encode(buildTrailer(bytes.length, name, sha256))

  const payloadBytes = bytes.length + trailer.length
  const side = imageSide(payloadBytes)
  const containerBytes = side * side * BYTES_PER_PIXEL

  // Uint8Array starts zero filled, which gives us the padding for free.
  const container = new Uint8Array(containerBytes)
  container.set(bytes, 0)
  container.set(trailer, bytes.length)

  const png = encode({
    width: side,
    height: side,
    data: container,
    depth: 8,
    channels: 3,
  })

  return {
    png,
    name,
    sha256,
    fileBytes: bytes.length,
    payloadBytes,
    containerBytes,
    paddingBytes: containerBytes - payloadBytes,
    width: side,
    height: side,
    pngBytes: png.length,
  }
}

// Decode any 8-bit PNG back to its plain R,G,B byte stream.
function pngToRgb(pngBytes) {
  let image
  try {
    image = decode(pngBytes)
  } catch (err) {
    throw new Error('This does not look like a PNG image.')
  }
  const { width, height, data, channels, depth, palette } = image
  if (depth !== 8) {
    throw new Error(`Only 8-bit PNGs are supported (this one is ${depth}-bit).`)
  }
  const pixels = width * height
  if (channels === 3 && !palette) {
    return { rgb: data, width, height }
  }
  const rgb = new Uint8Array(pixels * 3)
  for (let i = 0; i < pixels; i++) {
    if (palette) {
      const colour = palette[data[i * channels]]
      rgb[i * 3] = colour[0]
      rgb[i * 3 + 1] = colour[1]
      rgb[i * 3 + 2] = colour[2]
    } else if (channels <= 2) {
      // greyscale (with or without alpha)
      const v = data[i * channels]
      rgb[i * 3] = v
      rgb[i * 3 + 1] = v
      rgb[i * 3 + 2] = v
    } else {
      // RGBA: drop alpha
      rgb[i * 3] = data[i * channels]
      rgb[i * 3 + 1] = data[i * channels + 1]
      rgb[i * 3 + 2] = data[i * channels + 2]
    }
  }
  return { rgb, width, height }
}

function indexOfBytes(haystack, needle, from) {
  outer: for (let i = from; i >= 0; i--) {
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) continue outer
    }
    return i
  }
  return -1
}

// Find the trailer. It starts right after the file, so a valid one is a
// "###SIZE: N :EZIS###" line that sits exactly at byte offset N.
function findTrailer(rgb) {
  const marker = textEncoder.encode('\n###SIZE: ')
  let at = indexOfBytes(rgb, marker, rgb.length - marker.length)
  while (at >= 0) {
    let end = rgb.length
    while (end > at && rgb[end - 1] === 0) end--
    const text = textDecoder.decode(rgb.subarray(at, end))
    const size = /^\n###SIZE: (\d+) :EZIS###/.exec(text)
    if (size && Number(size[1]) === at) {
      const name = /###NAME: (.*) :ENAM###/.exec(text)
      const sha = /###SHA256: ([0-9a-f]{64}) :652AHS###/.exec(text)
      const version = /###VERSION: (.*) :NOISREV###/.exec(text)
      return {
        size: at,
        name: name ? name[1] : null,
        sha256: sha ? sha[1] : null,
        version: version ? version[1] : null,
      }
    }
    at = indexOfBytes(rgb, marker, at - 1)
  }
  return null
}

// PNG bytes -> original file bytes
export async function pngToFile(pngBytes) {
  const input =
    pngBytes instanceof Uint8Array ? pngBytes : new Uint8Array(pngBytes)
  const { rgb, width, height } = pngToRgb(input)
  const trailer = findTrailer(rgb)

  if (!trailer) {
    // Not made by file2png (or the trailer is gone). Hand back the raw pixel
    // bytes without the zero padding so nothing is lost.
    let end = rgb.length
    while (end > 0 && rgb[end - 1] === 0) end--
    const bytes = rgb.slice(0, end)
    return {
      bytes,
      name: null,
      hasTrailer: false,
      verified: false,
      expectedSha256: null,
      sha256: await sha256Hex(bytes),
      fileBytes: bytes.length,
      width,
      height,
    }
  }

  const bytes = rgb.slice(0, trailer.size)
  const sha256 = await sha256Hex(bytes)
  // only keep the last path part of the stored name
  const name = trailer.name ? trailer.name.split(/[\\/]/).pop() : null
  return {
    bytes,
    name,
    hasTrailer: true,
    verified: trailer.sha256 !== null && trailer.sha256 === sha256,
    expectedSha256: trailer.sha256,
    sha256,
    fileBytes: bytes.length,
    version: trailer.version,
    width,
    height,
  }
}
