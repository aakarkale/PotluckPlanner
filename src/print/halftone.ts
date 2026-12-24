// A tiny two-ink press. Artwork is drawn in ordinary colours, separated into a
// blue plate and a tomato plate, then screened into dots, which is how a real
// two-colour cookbook is printed. Greens land on the blue plate, reds and
// yellows on the tomato plate, browns on both.

/** Nominal ink colours used to separate artwork (0..1 RGB). The colours that
 *  actually reach the screen come from the CSS tokens, per theme. */
const BLUE = [0.12, 0.25, 0.82] as const
const TOMATO = [1, 0.33, 0.21] as const

/** Screen angles 60 degrees apart, so the two dot grids never beat into moire. */
export const BLUE_ANGLE = (15 * Math.PI) / 180
export const TOMATO_ANGLE = (75 * Math.PI) / 180

export interface Plates {
  width: number
  height: number
  /** Ink coverage per pixel, 0..1. */
  blue: Float32Array
  tomato: Float32Array
}

const clamp = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n)

/** Press curve: drop the faintest tone to bare paper and hold back the mids,
 *  so a golden crust keeps its highlights instead of printing as flat red. */
const curve = (ink: number, floor: number, ceiling: number, gamma: number) =>
  clamp((ink - floor) / (ceiling - floor)) ** gamma

type Paint = (ctx: CanvasRenderingContext2D) => void

/** Drawn artwork uses a 100 x 100 space centred on the dish. */
export const centred =
  (paint: Paint) =>
  (ctx: CanvasRenderingContext2D, width: number, height: number): void => {
    ctx.scale(width / 100, height / 100)
    ctx.translate(50, 50)
    paint(ctx)
  }

/** Brings a photo to an even exposure before printing, in place. A moody, dark
 *  shot would otherwise come out solid blue on white paper and blank on blue. */
export function evenExposure(data: Uint8ClampedArray): void {
  let total = 0
  for (let i = 0; i < data.length; i += 4) {
    total += 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]
  }
  const mean = total / (data.length / 4) / 255
  if (mean <= 0 || mean >= 1) return
  const gamma = Math.min(1.1, Math.max(0.4, Math.log(0.54) / Math.log(mean)))
  const curve = Uint8ClampedArray.from({ length: 256 }, (_, v) => 255 * (v / 255) ** gamma)
  for (let i = 0; i < data.length; i++) if (i % 4 !== 3) data[i] = curve[data[i]]
}

/** Draws a picture into an offscreen canvas and separates it. */
export function separate(
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void,
  width: number,
  height: number,
  darkPaper = false,
): Plates {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return separatePixels(new Uint8ClampedArray(width * height * 4), width, height)
  draw(ctx, width, height)
  return separatePixels(ctx.getImageData(0, 0, width, height).data, width, height, darkPaper)
}

/**
 * Splits RGBA pixels into the two plates. Needs no browser, so the link
 * previews (`previews/`) print with it too.
 *
 * On dark paper the "blue" plate is printed in pale ink, so it carries the
 * light areas instead of the dark ones; otherwise the picture would come out
 * as a photographic negative.
 */
export function separatePixels(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  darkPaper = false,
): Plates {
  const blue = new Float32Array(width * height)
  const tomato = new Float32Array(width * height)
  for (let i = 0; i < blue.length; i++) {
    const alpha = data[i * 4 + 3] / 255
    if (alpha === 0) continue
    // Composite over white paper before separating.
    const r = (data[i * 4] / 255) * alpha + 1 - alpha
    const g = (data[i * 4 + 1] / 255) * alpha + 1 - alpha
    const b = (data[i * 4 + 2] / 255) * alpha + 1 - alpha

    const blueInk = clamp((1 - r) / (1 - BLUE[0]))
    const afterBlueG = 1 - blueInk * (1 - BLUE[1])
    const afterBlueB = 1 - blueInk * (1 - BLUE[2])
    const fromG = (1 - g / afterBlueG) / (1 - TOMATO[1])
    const fromB = (1 - b / afterBlueB) / (1 - TOMATO[2])
    const tomatoInk = clamp(fromG * 0.65 + fromB * 0.35)

    if (darkPaper) {
      // Cast shadows are the soft, see-through part of the artwork. Blue paper
      // is already darker than any shadow, so they are simply not printed.
      const solid = curve(alpha, 0.8, 1, 1)
      const light = 0.3 * r + 0.55 * g + 0.15 * b
      // Blue crockery would vanish into blue paper; give it a light tint.
      const crockery = curve(b - Math.max(r, g), 0.2, 0.6, 1) * 0.34
      blue[i] = solid * Math.max(curve(light, 0.3, 1, 1.35) * 0.95, crockery)
      // Deep browns print as bare blue paper, which keeps their edges.
      tomato[i] = solid * curve(tomatoInk, 0.3, 0.95, 1.2) * curve(light, 0.14, 0.36, 1)
    } else {
      blue[i] = curve(blueInk, 0.05, 0.92, 1.1)
      tomato[i] = curve(tomatoInk, 0.12, 0.95, 1.35)
    }
  }
  return { width, height, blue, tomato }
}

/** One plate screened into dots: flat [x, y, radius] triples in plate pixels.
 *  Bare paper has no dots, unless `keepEmpty` asks for the whole grid (radius 0),
 *  which lets one picture's dots be matched to another's. */
export function screen(
  plate: Float32Array,
  width: number,
  height: number,
  pitch: number,
  angle: number,
  keepEmpty = false,
): number[] {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const reach = Math.ceil(Math.hypot(width, height) / 2 / pitch) + 1
  const probe = pitch / 3
  const bleed = pitch / 2
  const dots: number[] = []

  for (let row = -reach; row <= reach; row++) {
    for (let col = -reach; col <= reach; col++) {
      const x = width / 2 + (col * cos - row * sin) * pitch
      const y = height / 2 + (col * sin + row * cos) * pitch
      // Dots centred just off the edge still show their inner half.
      if (x < -bleed || y < -bleed || x >= width + bleed || y >= height + bleed) continue

      // Average a 3 x 3 patch so a dot reflects its whole cell.
      let sum = 0
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const px = Math.min(width - 1, Math.max(0, Math.round(x + dx * probe)))
          const py = Math.min(height - 1, Math.max(0, Math.round(y + dy * probe)))
          sum += plate[py * width + px]
        }
      }
      const radius = dotRadius(sum / 9, pitch)
      if (radius > 0 || keepEmpty) dots.push(x, y, radius)
    }
  }
  return dots
}

/** Dot size for a given ink coverage: area-true until neighbours touch, then
 *  easing up to the size that fills the cell corner to corner. */
function dotRadius(tone: number, pitch: number): number {
  if (tone < 0.03) return 0
  const touching = Math.PI / 4
  if (tone <= touching) return pitch * Math.sqrt(tone / Math.PI)
  return pitch * (0.5 + 0.22 * ((tone - touching) / (1 - touching)))
}
