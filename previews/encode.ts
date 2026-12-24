// Turns a card into files a chat app can show. The card is only ever two inks
// on white, so a pixel is stored as "how much blue, how much tomato" instead of
// a colour. That keeps the files small and the dots clean.
import { deflateSync } from 'node:zlib'
import { GIFEncoder } from 'gifenc'
import h264 from 'h264-mp4-encoder'
import { INKS } from '@/print/inks'
import { type Card, type Frame, HEIGHT, WIDTH } from './card'
import { FORMATS, type Format } from './formats'

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
const BLUE = channels(INKS.light.blue)
const TOMATO = channels(INKS.light.tomato)

/** Steps of coverage kept per ink. Four squared is sixteen colours: four bits. */
const STEPS = 4

const PALETTE = Array.from({ length: STEPS * STEPS }, (_, i) => {
  const blue = Math.floor(i / STEPS) / (STEPS - 1)
  const tomato = (i % STEPS) / (STEPS - 1)
  return [0, 1, 2].map((c) =>
    Math.round(255 * (1 - blue * (1 - BLUE[c])) * (1 - tomato * (1 - TOMATO[c]))),
  ) as [number, number, number]
})

/** Two plates to one palette number per pixel. */
function toInks({ blue, tomato }: Frame): Uint8Array {
  const inks = new Uint8Array(blue.length)
  const per = 255 / (STEPS - 1)
  for (let i = 0; i < inks.length; i++) {
    inks[i] = Math.round(blue[i] / per) * STEPS + Math.round(tomato[i] / per)
  }
  return inks
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function chunk(name: string, body: Uint8Array): Buffer {
  const out = Buffer.alloc(body.length + 12)
  out.writeUInt32BE(body.length, 0)
  out.write(name, 4, 'latin1')
  out.set(body, 8)
  let crc = 0xffffffff
  for (let i = 4; i < body.length + 8; i++) crc = CRC[(crc ^ out[i]) & 255] ^ (crc >>> 8)
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, body.length + 8)
  return out
}

/** A PNG with two pixels to the byte. */
function encodePng(card: Card): Buffer {
  const inks = toInks(card.still(WIDTH, HEIGHT))
  const stride = WIDTH / 2 + 1
  const rows = Buffer.alloc(stride * HEIGHT)
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x += 2) {
      const i = y * WIDTH + x
      rows[y * stride + 1 + x / 2] = (inks[i] << 4) | inks[i + 1]
    }
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(WIDTH, 0)
  header.writeUInt32BE(HEIGHT, 4)
  header.set([4, 3, 0, 0, 0], 8) // four bits a pixel, palette colour
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('PLTE', Buffer.from(PALETTE.flat())),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', new Uint8Array()),
  ])
}

function encodeGif(card: Card): Uint8Array {
  const { width, height } = FORMATS.gif
  const gif = GIFEncoder()
  let first = true
  for (const frame of card.film(width, height, 10)) {
    // The palette is written once and shared by every frame.
    const palette = first ? PALETTE : undefined
    gif.writeFrame(toInks(frame), width, height, { palette, delay: frame.duration, repeat: 0 })
    first = false
  }
  gif.finish()
  return gif.bytes()
}

/** Every pair of ink strengths as video brightness and colour (BT.601). */
const LEVELS = 64
const YUV = [0, 1, 2].map((channel) => {
  const table = new Uint8Array(LEVELS * LEVELS)
  for (let i = 0; i < table.length; i++) {
    const blue = Math.floor(i / LEVELS) / (LEVELS - 1)
    const tomato = (i % LEVELS) / (LEVELS - 1)
    const [r, g, b] = [0, 1, 2].map(
      (c) => (1 - blue * (1 - BLUE[c])) * (1 - tomato * (1 - TOMATO[c])),
    )
    table[i] = Math.round(
      channel === 0
        ? 16 + 65.481 * r + 128.553 * g + 24.966 * b
        : channel === 1
          ? 128 - 37.797 * r - 74.203 * g + 112 * b
          : 128 + 112 * r - 93.786 * g - 18.214 * b,
    )
  }
  return table
})

/** Video stores colour at half size, so each colour covers a 2 x 2 patch. */
function toYuv({ blue, tomato }: Frame, width: number, height: number): Uint8Array {
  const size = width * height
  const out = new Uint8Array(size * 1.5)
  for (let i = 0; i < size; i++) out[i] = YUV[0][(blue[i] >> 2) * LEVELS + (tomato[i] >> 2)]
  let at = size
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2, at++) {
      const i = y * width + x
      const j = i + width
      const pair =
        ((blue[i] + blue[i + 1] + blue[j] + blue[j + 1]) >> 4) * LEVELS +
        ((tomato[i] + tomato[i + 1] + tomato[j] + tomato[j + 1]) >> 4)
      out[at] = YUV[1][pair]
      out[at + size / 4] = YUV[2][pair]
    }
  }
  return out
}

/** Moves the index in front of the pictures, so a player can start before the
 *  whole file has arrived. */
function indexFirst(file: Uint8Array): Uint8Array {
  const source = Buffer.from(file)
  const boxes: { name: string; start: number; end: number }[] = []
  for (let at = 0; at + 8 <= source.length; ) {
    const size = source.readUInt32BE(at)
    if (size < 8) return file
    boxes.push({ name: source.toString('latin1', at + 4, at + 8), start: at, end: at + size })
    at += size
  }
  const find = (name: string) => boxes.find((box) => box.name === name)
  const [type, data, index] = [find('ftyp'), find('mdat'), find('moov')]
  if (!type || !data || !index || index.start < data.start) return file

  const moov = Buffer.from(source.subarray(index.start, index.end))
  const shift = type.end + moov.length - data.start
  // `stco` lists where each run of pictures starts; those places have moved.
  const offsets = moov.indexOf('stco', 0, 'latin1')
  if (offsets === -1) return file
  const count = moov.readUInt32BE(offsets + 8)
  for (let i = 0; i < count; i++) {
    const at = offsets + 12 + i * 4
    moov.writeUInt32BE(moov.readUInt32BE(at) + shift, at)
  }
  return Buffer.concat([source.subarray(0, type.end), moov, source.subarray(data.start, data.end)])
}

async function encodeMp4(card: Card): Promise<Uint8Array> {
  const { width, height } = FORMATS.mp4
  const fps = 24
  const encoder = await h264.createH264MP4Encoder()
  try {
    Object.assign(encoder, { width, height, frameRate: fps, quantizationParameter: 32, speed: 10 })
    encoder.initialize()
    for (const frame of card.film(width, height, fps)) {
      const picture = toYuv(frame, width, height)
      const repeats = Math.max(1, Math.round((frame.duration / 1000) * fps))
      for (let i = 0; i < repeats; i++) encoder.addFrameYuv(picture)
    }
    encoder.finalize()
    return indexFirst(encoder.FS.readFile(encoder.outputFilename))
  } finally {
    encoder.delete()
  }
}

export async function encode(card: Card, format: Format): Promise<Uint8Array> {
  if (format === 'png') return encodePng(card)
  if (format === 'gif') return encodeGif(card)
  return encodeMp4(card)
}
