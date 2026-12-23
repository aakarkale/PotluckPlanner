import { BLUE_ANGLE, type Plates, screen, TOMATO_ANGLE } from '@/print/halftone'
import { INKS, type Paper } from '@/print/inks'

/** Printed pixels per plate pixel. Plates are made at CSS size, which is all the
 *  detail a dot can carry; only the dots themselves need to be sharp. */
const SHARPNESS = 2

/** Screens both plates and prints them on a canvas, one ink over the other.
 *  The canvas is `SHARPNESS` times the size of the plates. */
export function impression(plates: Plates, pitch: number, paper: Paper): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = plates.width * SHARPNESS
  canvas.height = plates.height * SHARPNESS
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  ctx.scale(SHARPNESS, SHARPNESS)

  const inks = INKS[paper]
  for (const [plate, angle, ink] of [
    [plates.blue, BLUE_ANGLE, inks.blue],
    [plates.tomato, TOMATO_ANGLE, inks.tomato],
  ] as const) {
    const dots = screen(plate, plates.width, plates.height, pitch, angle)
    ctx.beginPath()
    for (let i = 0; i < dots.length; i += 3) {
      ctx.moveTo(dots[i] + dots[i + 2], dots[i + 1])
      ctx.arc(dots[i], dots[i + 1], dots[i + 2], 0, Math.PI * 2)
    }
    // Real inks are see-through on white paper; on blue paper they are opaque.
    ctx.globalCompositeOperation = paper === 'dark' ? 'source-over' : 'multiply'
    ctx.fillStyle = ink
    ctx.fill()
  }
  return canvas
}
