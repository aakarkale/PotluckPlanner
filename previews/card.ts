// The picture that goes with a shared link: a cookbook cover with the event's
// name on it. The same press prints it as on the site (src/print), so the card
// in the chat and the page behind it match.
//
// The motion is the landing page's idea in small: dinner's dots fall away to a
// set, empty table, then swell back into dinner. Many apps only ever show the
// first frame, so every film starts and ends on the finished picture, and the
// words never move.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { createCanvas, GlobalFonts, loadImage, type SKRSContext2D } from '@napi-rs/canvas'
import { coverDishes, coverPhoto } from '@/print/covers'
import { type DishKind, paintDish } from '@/print/dishes'
import {
  BLUE_ANGLE,
  centred,
  evenExposure,
  type Plates,
  screen,
  separatePixels,
  TOMATO_ANGLE,
} from '@/print/halftone'
import { INKS } from '@/print/inks'
import { formatLongDate, INVITATION, isPast, printable, servedKinds, type SharedEvent } from './event'

export const WIDTH = 1200
export const HEIGHT = 630

/** The picture strip, the same shape as the cover photos and the page header. */
const STRIP = 366
const PITCH = 6
/** Some apps trim the sides to fit their own shape: WhatsApp on a computer was
 *  seen cutting 93 px off each. Words and the mark stay well inside that. */
const MARGIN = 130

const { paper, blue: BLUE, tomato: TOMATO } = INKS.light

/** Files are bundled with the function (see `includeFiles` in vercel.json). */
const asset = (file: string) => path.join(process.cwd(), 'src/assets', file)

const DISPLAY = 'Caprasimo, "Caprasimo Ext"'
const TEXT = 'Figtree, "Figtree Ext"'

let fontsLoaded = false
function loadFonts() {
  if (fontsLoaded) return
  for (const [family, file] of [
    ['Caprasimo', 'caprasimo-latin-400-normal'],
    ['Caprasimo Ext', 'caprasimo-latin-ext-400-normal'],
    ['Figtree', 'figtree-latin-wght-normal'],
    ['Figtree Ext', 'figtree-latin-ext-wght-normal'],
  ]) {
    if (!GlobalFonts.registerFromPath(asset(`fonts/${file}.woff2`), family)) {
      throw new Error(`could not load ${file}`)
    }
  }
  fontsLoaded = true
}

// ---------------------------------------------------------------------------
// Pictures
// ---------------------------------------------------------------------------

/** Every dot of the strip, one plate per ink, on grids all pictures share. */
interface Picture {
  blue: number[]
  tomato: number[]
}

interface Placed {
  kind: DishKind
  x: number
  y: number
  size: number
}

function printed(draw: (ctx: SKRSContext2D) => void): Picture {
  const canvas = createCanvas(WIDTH, STRIP)
  const ctx = canvas.getContext('2d')
  draw(ctx)
  const { data } = ctx.getImageData(0, 0, WIDTH, STRIP)
  const plates: Plates = separatePixels(data, WIDTH, STRIP)
  return {
    blue: screen(plates.blue, WIDTH, STRIP, PITCH, BLUE_ANGLE, true),
    tomato: screen(plates.tomato, WIDTH, STRIP, PITCH, TOMATO_ANGLE, true),
  }
}

/** Dishes seen from above, drawn with the site's own artwork. */
const table = (dishes: Placed[]): Picture =>
  printed((ctx) => {
    for (const { kind, x, y, size } of dishes) {
      ctx.save()
      ctx.translate(x - size / 2, y - size / 2)
      // The two canvas libraries share an API but not a type.
      centred(paintDish(kind))(ctx as unknown as CanvasRenderingContext2D, size, size)
      ctx.restore()
    }
  })

async function photograph(name: string): Promise<Picture> {
  const photo = await loadImage(await readFile(asset(`photos/${name}-cover.webp`)))
  return printed((ctx) => {
    // Fill the strip and crop the overflow, like object-fit: cover.
    const scale = Math.max(WIDTH / photo.width, STRIP / photo.height)
    const width = photo.width * scale
    const height = photo.height * scale
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(photo, (WIDTH - width) / 2, (STRIP - height) / 2, width, height)
    const image = ctx.getImageData(0, 0, WIDTH, STRIP)
    evenExposure(image.data)
    ctx.putImageData(image, 0, 0)
  })
}

/** A row of plates that runs off both ends, so the table feels longer. */
function row(kinds: DishKind[]): Placed[] {
  const gap = WIDTH / (kinds.length - 1)
  return kinds.map((kind, i) => ({
    kind,
    x: i * gap,
    y: STRIP / 2 + (i % 2 ? 26 : -26),
    size: Math.min(gap * 1.08, STRIP * 0.86),
  }))
}

const SETTING = row(Array<DishKind>(5).fill('empty-plate'))

/** What the platform's own card serves up. */
const HOUSE_DINNER: DishKind[] = ['biryani', 'pie', 'samosas', 'salad', 'jalebi']
const HOUSE_SECONDS: DishKind[] = ['mac', 'lemonade', 'paneer', 'potato-salad', 'cookies']

// ---------------------------------------------------------------------------
// Words
// ---------------------------------------------------------------------------

/** Breaks a title into at most two lines at the largest size that fits. */
function setTitle(ctx: SKRSContext2D, title: string): { lines: string[]; size: number } {
  const room = WIDTH - MARGIN * 2
  const words = title.split(/\s+/).filter(Boolean)
  const width = (text: string) => ctx.measureText(text).width

  for (const [size, limit] of [
    [104, 1],
    [92, 1],
    [80, 1],
    [74, 1],
    [68, 2],
    [62, 2],
    [54, 2],
  ]) {
    ctx.font = `${size}px ${DISPLAY}`
    if (limit === 1) {
      if (width(title) <= room) return { lines: [title], size }
      continue
    }
    // Break where the two lines come out most even.
    let best: string[] | null = null
    let widest = Infinity
    for (let i = 1; i < words.length; i++) {
      const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')]
      const longest = Math.max(...lines.map(width))
      if (longest <= room && longest < widest) [best, widest] = [lines, longest]
    }
    if (best) return { lines: best, size }
  }

  // Longer than a cover can hold: two full lines, then an ellipsis.
  const lines = ['', '']
  let line = 0
  for (const letter of Array.from(title)) {
    if (width(lines[line] + letter + '…') > room) {
      if (line === 1) return { lines: [lines[0].trim(), `${lines[1].trim()}…`], size: 54 }
      const cut = lines[0].lastIndexOf(' ')
      if (cut > 0 && letter !== ' ') [lines[0], lines[1]] = [lines[0].slice(0, cut), lines[0].slice(cut + 1)]
      line = 1
    }
    lines[line] += letter
  }
  return { lines: lines.map((text) => text.trim()).filter(Boolean), size: 54 }
}

interface Words {
  title: string
  /** Blue: settled. */
  settled: string
  /** Tomato: still needed. */
  needed: string
}

function setWords(ctx: SKRSContext2D, { title, settled, needed }: Words) {
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = BLUE
  const { lines, size } = setTitle(ctx, title)
  const leading = size * 1.02
  // The title sits in the middle of what is left above the last line.
  const top = STRIP + 16
  const base = HEIGHT - 40
  const room = base - 46 - top
  let y = top + (room - leading * lines.length) / 2 + size * 0.86
  ctx.font = `${size}px ${DISPLAY}`
  for (const line of lines) {
    ctx.fillText(line, MARGIN - size * 0.03, y)
    y += leading
  }

  ctx.font = `700 35px ${TEXT}`
  ctx.fillText(settled, MARGIN, base)
  const after = settled ? ctx.measureText(settled).width + 28 : 0
  ctx.fillStyle = TOMATO
  ctx.fillText(needed, MARGIN + after, base)
}

/** Two inks overlapping: the brand mark, printed like everything else. */
function setMark(ctx: SKRSContext2D) {
  const size = 56
  ctx.save()
  ctx.translate(WIDTH - MARGIN - size, HEIGHT - 40 - 44)
  ctx.scale(size / 32, size / 32)
  ctx.globalCompositeOperation = 'multiply'
  for (const [x, y, r, ink] of [
    [12, 14, 11, BLUE],
    [21, 19, 10, TOMATO],
  ] as const) {
    ctx.fillStyle = ink
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

// ---------------------------------------------------------------------------
// The film
// ---------------------------------------------------------------------------

const clamp = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n)
const easeIn = (t: number) => t * t
const easeOut = (t: number) => 1 - (1 - t) ** 3

/** Dots pass through a fine, even screen on their way to the next picture. */
const FINE = PITCH * 0.11
/** How far out of register the tomato plate lands before it settles. */
const SLIP = { x: 13, y: -7 }
/** Share of a change that the left edge starts before the right edge does. */
const SWEEP = 0.45

/** One moment of a card, as ink coverage (0..255) rather than colours. */
export interface Frame {
  blue: Uint8Array
  tomato: Uint8Array
  /** How long it stays up, in milliseconds. */
  duration: number
}

/** Prints one round, soft-edged dot. The canvas can do this too, but a film has
 *  a couple of million of them and this is about ten times as fast. */
function stamp(plate: Uint8Array, width: number, bottom: number, x: number, y: number, r: number) {
  const reach = r + 0.5
  const top = Math.max(0, Math.ceil(y - reach - 0.5))
  const end = Math.min(bottom - 1, Math.floor(y + reach - 0.5))
  const left = Math.max(0, Math.ceil(x - reach - 0.5))
  const right = Math.min(width - 1, Math.floor(x + reach - 0.5))
  // Dots smaller than a pixel print as a faint pixel, not as nothing.
  const strength = r < 0.5 ? 255 * r * 2 : 255
  for (let py = top; py <= end; py++) {
    const dy = py + 0.5 - y
    for (let px = left; px <= right; px++) {
      const dx = px + 0.5 - x
      const edge = reach - Math.sqrt(dx * dx + dy * dy)
      if (edge <= 0) continue
      const i = py * width + px
      const ink = plate[i] + (edge >= 1 ? strength : strength * edge)
      plate[i] = ink > 255 ? 255 : ink
    }
  }
}

/** Prints one plate part-way (0..1) from one picture's dots to the next's. */
function print(plate: Uint8Array, width: number, a: number[], b: number[], progress: number, second: boolean) {
  const scale = width / WIDTH
  const bottom = Math.round(STRIP * scale)
  const rest = second ? 0 : FINE
  for (let i = 0; i < a.length; i += 3) {
    const local = clamp((progress - (a[i] / WIDTH) * SWEEP) / (1 - SWEEP))
    let radius: number
    let slip = 0
    if (local < 0.5) radius = a[i + 2] + (rest - a[i + 2]) * easeIn(local * 2)
    else {
      const t = easeOut(local * 2 - 1)
      radius = rest + (b[i + 2] - rest) * t
      if (second) slip = 1 - t
    }
    if (radius <= 0.1) continue
    const x = (a[i] + SLIP.x * slip) * scale
    const y = (a[i + 1] + SLIP.y * slip) * scale
    stamp(plate, width, bottom, x, y, radius * scale)
  }
}

/** Pulls the two inks back apart from ordinary pixels. Tomato leaves red alone,
 *  so red gives the blue ink, and green then gives the tomato. */
function toPlates(data: Uint8ClampedArray): Pick<Frame, 'blue' | 'tomato'> {
  const [red, green] = [1, 3].map((i) => parseInt(BLUE.slice(i, i + 2), 16) / 255)
  const tomatoGreen = parseInt(TOMATO.slice(3, 5), 16) / 255
  const blue = new Uint8Array(data.length / 4)
  const tomato = new Uint8Array(data.length / 4)
  for (let i = 0; i < blue.length; i++) {
    const first = clamp((1 - data[i * 4] / 255) / (1 - red))
    const paperLeft = 1 - first * (1 - green)
    blue[i] = Math.round(first * 255)
    tomato[i] = Math.round(clamp((1 - data[i * 4 + 1] / 255 / paperLeft) / (1 - tomatoGreen)) * 255)
  }
  return { blue, tomato }
}

/** A printed card: draw any moment of it, at any size. */
export interface Card {
  /** The finished card. */
  still(width: number, height: number): Frame
  /** One loop, starting and ending on the finished card. */
  film(width: number, height: number, fps: number): Generator<Frame>
}

/** One picture turning into the next, in milliseconds. */
const CHANGE = 1000
/** Rests: the finished picture stays up long enough to read the name twice. */
const REST = { dinner: 2400, table: 500 }

function compose(pictures: { picture: Picture; rest: number }[], words: Words): Card {
  /** The words never move, so they are set once and every frame starts there. */
  const letter = (width: number, height: number) => {
    const ctx = createCanvas(width, height).getContext('2d')
    ctx.scale(width / WIDTH, height / HEIGHT)
    ctx.fillStyle = paper
    ctx.fillRect(0, 0, WIDTH, HEIGHT)
    setWords(ctx, words)
    setMark(ctx)
    return toPlates(ctx.getImageData(0, 0, width, height).data)
  }

  const frame = (
    lettering: Pick<Frame, 'blue' | 'tomato'>,
    width: number,
    from: Picture,
    to: Picture,
    progress: number,
    duration: number,
  ): Frame => {
    const blue = lettering.blue.slice()
    const tomato = lettering.tomato.slice()
    print(blue, width, from.blue, to.blue, progress, false)
    print(tomato, width, from.tomato, to.tomato, progress, true)
    return { blue, tomato, duration }
  }

  return {
    still(width, height) {
      const { picture } = pictures[0]
      return frame(letter(width, height), width, picture, picture, 0, 0)
    },
    *film(width, height, fps) {
      const lettering = letter(width, height)
      const steps = Math.round((CHANGE / 1000) * fps)
      for (let i = 0; i < pictures.length; i++) {
        const { picture, rest } = pictures[i]
        const { picture: next } = pictures[(i + 1) % pictures.length]
        // The film ends as it began, so the first rest is split across the loop.
        yield frame(lettering, width, picture, picture, 0, i === 0 ? rest / 2 : rest)
        for (let step = 1; step < steps; step++) {
          yield frame(lettering, width, picture, next, step / steps, 1000 / fps)
        }
      }
      const { picture, rest } = pictures[0]
      yield frame(lettering, width, picture, picture, 0, rest / 2)
    },
  }
}

/** The card for Potluck itself. */
export async function houseCard(): Promise<Card> {
  loadFonts()
  return compose(
    [
      { picture: table(row(HOUSE_DINNER)), rest: REST.dinner },
      { picture: table(SETTING), rest: REST.table },
      { picture: table(row(HOUSE_SECONDS)), rest: REST.dinner },
    ],
    {
      title: 'Plan a potluck without the endless group chat',
      settled: 'Every dish is in one list that stays up to date.',
      needed: '',
    },
  )
}

/** The card for one event: its cover, then its table as it stands. */
export async function eventCard(event: SharedEvent): Promise<Card> {
  loadFonts()
  const photo = coverPhoto(event.name)
  const [left, middle, right] = coverDishes(event.name)
  const cover = photo
    ? await photograph(photo)
    : table([
        { kind: left, x: 190, y: STRIP / 2 + 34, size: 430 },
        { kind: right, x: 1010, y: STRIP / 2 + 34, size: 430 },
        { kind: middle, x: 600, y: STRIP / 2 - 26, size: 430 },
      ])

  // Dishes people have added sit among empty plates, which are theirs to fill.
  // The middle seats fill first: the outer two run off the edge of the card.
  const served = servedKinds(event)
  const seats = SETTING.map((seat) => ({ ...seat }))
  served.forEach((kind, i) => (seats[[1, 2, 3, 0, 4][i]].kind = kind))

  const pictures = [
    { picture: cover, rest: REST.dinner },
    { picture: table(SETTING), rest: REST.table },
  ]
  if (served.length) pictures.push({ picture: table(seats), rest: REST.dinner })

  return compose(pictures, {
    // A name in letters we have no type for is left to the chat app to show.
    title: printable(event.name) || INVITATION,
    settled: event.date ? formatLongDate(event.date) : '',
    needed: event.date && isPast(event.date) ? '' : 'What are you bringing?',
  })
}
