// Scroll choreography for the landing page: loose ink gathers into one dish,
// then into a whole table. Loaded on demand, and never for reduced motion.

import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import type { DishKind } from '@/print/dishes'
import type { Paper } from '@/print/inks'
import { type Blob, type Composition, createPress, type Progress } from './press'
import { nextSpecial, sideFor } from './specials'
import { SEATS } from './table'

gsap.registerPlugin(ScrollTrigger)

export interface SceneElements {
  section: HTMLElement
  canvas: HTMLCanvasElement
  hero: HTMLElement
  answer: HTMLElement
  finale: HTMLElement
  labels: HTMLElement[]
  openSeat: HTMLElement
}

/** Seconds each dish stays on. The special and its side change by turns. */
const TURN = 5

export interface Scene {
  setPaper: (paper: Paper) => void
  destroy: () => void
}

/** Same query as the `wide` variant in index.css, so words and dots agree. */
const isWide = () => window.matchMedia('(min-width: 860px) and (min-aspect-ratio: 21/20)').matches

/** [x, y, radius, plate] in fractions of the view; radius of its short side.
 *  Kept clear of the headline: right of it when wide, below it when tall.
 *  The first two hold the special and its side, and are placed so the side's
 *  plate never reaches the special's circle. */
const WIDE_BLOBS: [number, number, number, 0 | 1][] = [
  [0.79, 0.45, 0.27, 1],
  [0.64, 0.78, 0.15, 0],
  [0.94, 0.66, 0.22, 0],
  [0.62, 0.3, 0.085, 0],
  [0.93, 0.2, 0.12, 0],
  [0.8, 0.88, 0.12, 1],
  [0.55, 0.92, 0.055, 1],
  [0.99, 0.4, 0.07, 1],
  [0.7, 0.14, 0.04, 1],
  [0.4, 0.95, 0.03, 0],
  [0.585, 0.56, 0.03, 1],
  [0.85, 0.09, 0.022, 0],
]
const TALL_BLOBS: [number, number, number, 0 | 1][] = [
  [0.7, 0.8, 0.3, 1],
  [0.21, 0.9, 0.26, 0],
  [1, 0.97, 0.2, 0],
  [0.94, 0.665, 0.09, 0],
  [0.1, 0.735, 0.075, 1],
  [0.36, 0.735, 0.045, 0],
  [0.52, 0.985, 0.08, 1],
  [0.03, 0.83, 0.04, 0],
]

function layout(width: number, height: number, dishes: Composition['dishes']) {
  const wide = isWide()
  const short = Math.min(width, height)
  const blobs: Blob[] = (wide ? WIDE_BLOBS : TALL_BLOBS).map(([x, y, r, plate]) => ({
    x: x * width,
    y: y * height,
    r: r * short,
    plate,
  }))

  const hero: Composition['hero'] = wide
    ? { kind: 'potato-salad', x: width * 0.68, y: height * 0.53, size: Math.min(height * 0.84, width * 0.52) }
    : { kind: 'potato-salad', x: width * 0.5, y: height * 0.64, size: Math.min(width * 0.96, height * 0.6) }

  // Three, two, three. Wide screens put the words in the middle of the table,
  // tall ones above it.
  const tableTop = wide ? 8 : Math.min(190, height * 0.24)
  const rowHeight = (height - tableTop - 8) / 3
  const label = wide ? 54 : 44
  const size = Math.min(rowHeight - label, width * (wide ? 0.18 : 0.305), 260)
  const columns = wide
    ? [[0.2, 0.5, 0.8], [0.12, 0.88], [0.2, 0.5, 0.8]]
    : [[0.175, 0.5, 0.825], [0.3, 0.7], [0.175, 0.5, 0.825]]
  const seats = columns.flatMap((row, i) =>
    row.map((x) => ({ x: x * width, y: tableTop + rowHeight * i + size / 2 + 2 })),
  )
  const table = SEATS.flatMap((seat, i) =>
    seat.kind ? [{ kind: seat.kind as DishKind, ...seats[i], size }] : [],
  )
  return { composition: { width, height, blobs, dishes, hero, table }, seats, size }
}

/** `onLost` fires if the phone reclaims the GPU; the caller starts over. */
export function createScene(
  elements: SceneElements,
  initialPaper: Paper,
  onLost: () => void,
): Scene | null {
  const press = createPress(elements.canvas)
  if (!press) return null

  let paper = initialPaper
  const first = nextSpecial()
  const dishes: Composition['dishes'] = [first, sideFor(first)]
  const progress: Progress = {
    intro: 0,
    servings: [
      { open: 0, turn: 1 },
      { open: 0, turn: 1 },
    ],
    gather: 0,
    spread: 0,
  }
  const draw = () => press.draw(progress)

  const nameDishes = () => {
    elements.canvas.dataset.special = dishes[0]
    elements.canvas.dataset.side = dishes[1]
  }

  const arrange = () => {
    const { clientWidth: width, clientHeight: height } = elements.canvas
    const { composition, seats, size } = layout(width, height, dishes)
    press.load(composition, paper)
    nameDishes()
    elements.labels.forEach((label, i) => {
      label.style.left = `${seats[i].x}px`
      label.style.top = `${seats[i].y + size / 2 + 2}px`
    })
    const open = SEATS.findIndex((seat) => seat.kind === null)
    Object.assign(elements.openSeat.style, {
      left: `${seats[open].x}px`,
      top: `${seats[open].y}px`,
      width: `${size * 0.88}px`,
      height: `${size * 0.88}px`,
    })
    draw()
  }

  const context = gsap.context(() => {
    gsap.to(progress, { intro: 1, duration: 1.1, ease: 'none', onUpdate: draw })

    const servings = progress.servings.map((serving, i) => {
      gsap.to(serving, {
        open: 1,
        duration: 0.8,
        delay: 0.5 + i * 0.25,
        ease: 'none',
        onUpdate: draw,
      })
      return gsap.fromTo(
        serving,
        { turn: 0 },
        { turn: 1, duration: 0.9, ease: 'none', paused: true, immediateRender: false, onUpdate: draw },
      )
    })
    const serve = (blob: 0 | 1, kind: DishKind) => {
      dishes[blob] = kind
      press.serve(blob, kind)
      nameDishes()
      servings[blob].restart()
    }

    const side = gsap.delayedCall(TURN / 2, () => serve(1, sideFor(dishes[0]))).pause()
    const special = gsap.delayedCall(TURN, () => {
      // Once the scroll has taken the ink away there is nothing to change.
      if (progress.gather === 0) {
        serve(0, nextSpecial())
        side.restart(true)
      }
      special.restart(true)
    })

    gsap
      .timeline({
        defaults: { ease: 'none' },
        onUpdate: draw,
        scrollTrigger: {
          trigger: elements.section,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.5,
        },
      })
      .to(elements.hero, { autoAlpha: 0, y: -40, duration: 0.09 }, 0.03)
      .to(progress, { gather: 1, duration: 0.38 }, 0.04)
      .fromTo(elements.answer, { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.08 }, 0.32)
      .to(elements.answer, { autoAlpha: 0, y: -30, duration: 0.07 }, 0.54)
      .to(progress, { spread: 1, duration: 0.32 }, 0.55)
      .fromTo(elements.finale, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.08 }, 0.79)
      .fromTo(
        [...elements.labels, elements.openSeat],
        { autoAlpha: 0 },
        { autoAlpha: 1, duration: 0.05, stagger: 0.008 },
        0.82,
      )
      .to({}, { duration: 0.06 }, 0.94)
  })

  arrange()

  // Phones fire resize whenever the address bar slides away. Only the width,
  // or a real change in height, is worth rebuilding every dot for.
  let lastWidth = elements.canvas.clientWidth
  let lastHeight = elements.canvas.clientHeight
  const observer = new ResizeObserver(() => {
    const { clientWidth, clientHeight } = elements.canvas
    // Fires once more, at no size, when the canvas is taken off the page.
    if (!clientWidth || !clientHeight) return
    if (clientWidth === lastWidth && Math.abs(clientHeight - lastHeight) < 2) return
    lastWidth = clientWidth
    lastHeight = clientHeight
    arrange()
  })
  observer.observe(elements.canvas)

  // Smooth wheel scrolling on desktop. Touch keeps its native feel.
  const lenis = new Lenis({ lerp: 0.12 })
  lenis.on('scroll', ScrollTrigger.update)
  const tick = (time: number) => lenis.raf(time * 1000)
  gsap.ticker.add(tick)
  gsap.ticker.lagSmoothing(0)

  elements.canvas.addEventListener('webglcontextlost', onLost)

  return {
    setPaper(next) {
      if (next === paper) return
      paper = next
      arrange()
    },
    destroy() {
      gsap.ticker.remove(tick)
      gsap.ticker.lagSmoothing(500, 33)
      lenis.destroy()
      observer.disconnect()
      elements.canvas.removeEventListener('webglcontextlost', onLost)
      context.revert()
      press.destroy()
    },
  }
}
