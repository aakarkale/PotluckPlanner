import { Pause, Play } from 'lucide-react'
import { useTheme } from 'next-themes'
import { useEffect, useRef, useState } from 'react'
import { DishPrint } from '@/components/dish-print'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import { Link } from '@/lib/router'
import { cn } from '@/lib/utils'
import type { Paper } from '@/print/inks'
import type { Scene } from './scene'
import { nextSpecial } from './specials'
import { SEATS } from './table'

/** Needs motion to be welcome and enough height to lay a table on. */
const CAN_ANIMATE = '(prefers-reduced-motion: no-preference) and (min-height: 540px)'

function Pitch() {
  const { user } = useAuth()
  return (
    <>
      <h1 className="font-display wide:text-[clamp(3.25rem,5.5vw,5.25rem)] text-[clamp(2.375rem,11.6vw,5rem)] leading-[0.98]">
        Who’s bringing the potato salad?
      </h1>
      <p className="wide:mt-6 wide:text-xl mt-4 max-w-[34ch] text-lg leading-snug text-pretty">
        Put the whole menu on one link. Guests claim a dish without signing up, and you see
        what’s still missing.
      </p>
      <Button asChild size="lg" className="wide:mt-8 mt-5">
        <Link to={user ? '/dashboard' : '/signup'}>Host a potluck</Link>
      </Button>
    </>
  )
}

function SeatLabel({ dish, who }: { dish: string; who: string | null }) {
  return (
    <>
      <span className="wide:text-lg block text-[0.9375rem] leading-tight font-bold">{dish}</span>
      <span
        className={cn(
          'wide:text-base block text-sm leading-tight',
          who ? 'text-muted-foreground' : 'text-unclaimed-foreground font-bold',
        )}
      >
        {who ?? 'Up for grabs'}
      </span>
    </>
  )
}

/** The same story without movement: one dish beside the pitch, then the table.
 *  The dish is a different one on every visit, but it never changes by itself. */
function StillTable() {
  const [special] = useState(nextSpecial)
  return (
    <section>
      <div className="wide:grid-cols-[1.2fr_1fr] mx-auto grid max-w-6xl items-center gap-10 px-4 py-10 sm:px-6 sm:py-16">
        <div>
          <Pitch />
        </div>
        <DishPrint kind={special} size={340} pitch={4.5} className="mx-auto" />
      </div>
      <div className="mx-auto max-w-5xl px-4 pt-6 pb-10 text-center sm:px-6">
        <h2 className="font-display text-4xl text-balance sm:text-5xl">
          Everybody brings something.
        </h2>
        <p className="mt-3 text-lg">And the gap is easy to see.</p>
        <ul className="mt-10 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-4">
          {SEATS.map((seat) => (
            <li key={seat.dish} className="flex flex-col items-center gap-2">
              {seat.kind ? (
                <DishPrint kind={seat.kind} size={136} />
              ) : (
                <span className="border-ink-tomato m-2 size-30 rounded-full border-[3px] border-dashed" />
              )}
              <span>
                <SeatLabel {...seat} />
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/** Loose ink, then one dish, then a full table, driven by the scroll. */
export function TableScene() {
  const [animate, setAnimate] = useState(() => window.matchMedia(CAN_ANIMATE).matches)
  // Bumped to rebuild the canvas from scratch when the GPU context is lost.
  const [attempt, setAttempt] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    const query = window.matchMedia(CAN_ANIMATE)
    const update = () => setAnimate(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  if (!animate) return <StillTable />
  return (
    <MovingTable
      key={attempt}
      paused={paused}
      onPause={setPaused}
      onUnsupported={() => setAnimate(false)}
      onLost={() => setAttempt((n) => n + 1)}
    />
  )
}

interface MovingTableProps {
  paused: boolean
  onPause: (paused: boolean) => void
  onUnsupported: () => void
  onLost: () => void
}

function MovingTable({ paused, onPause, onUnsupported, onLost }: MovingTableProps) {
  const { resolvedTheme } = useTheme()
  const paper: Paper = resolvedTheme === 'dark' ? 'dark' : 'light'
  const latestPaper = useRef(paper)
  latestPaper.current = paper

  const section = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const hero = useRef<HTMLDivElement>(null)
  const answer = useRef<HTMLDivElement>(null)
  const finale = useRef<HTMLDivElement>(null)
  const openSeat = useRef<HTMLSpanElement>(null)
  const labels = useRef<HTMLUListElement>(null)
  const stop = useRef<HTMLButtonElement>(null)
  const latestPaused = useRef(paused)
  latestPaused.current = paused
  const scene = useRef<Scene | null>(null)
  const callbacks = useRef({ onUnsupported, onLost })
  callbacks.current = { onUnsupported, onLost }

  useEffect(() => {
    let cancelled = false
    // Words first: the animation code arrives after the page is readable.
    import('./scene')
      .then(({ createScene }) => {
        if (cancelled) return
        scene.current = createScene(
          {
            section: section.current!,
            canvas: canvas.current!,
            hero: hero.current!,
            answer: answer.current!,
            finale: finale.current!,
            openSeat: openSeat.current!,
            stop: stop.current!,
            labels: Array.from(labels.current!.children) as HTMLElement[],
          },
          latestPaper.current,
          () => callbacks.current.onLost(),
        )
        if (!scene.current) callbacks.current.onUnsupported()
        else if (latestPaused.current) scene.current.setPaused(true)
      })
      .catch(() => {
        if (!cancelled) callbacks.current.onUnsupported()
      })
    return () => {
      cancelled = true
      scene.current?.destroy()
      scene.current = null
    }
  }, [])

  useEffect(() => {
    scene.current?.setPaper(paper)
  }, [paper])

  return (
    <section ref={section} data-testid="table-scene" className="relative h-[380svh]">
      <div className="sticky top-16 h-[calc(100svh-4rem)] overflow-hidden">
        <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />

        <div ref={hero} className="absolute inset-0">
          <div className="wide:flex wide:flex-col wide:items-start wide:justify-center wide:pt-0 wide:pb-12 mx-auto h-full max-w-6xl px-4 pt-4 sm:px-6 sm:pt-8">
            <div className="wide:max-w-[54%]">
              <Pitch />
            </div>
          </div>
          {/* Placed and shown by the scene, once there is something to stop. */}
          <Button
            ref={stop}
            variant="outline"
            size="icon"
            className="invisible absolute -mt-5 -ml-5"
            aria-label={paused ? 'Play the dishes' : 'Pause the dishes'}
            onClick={() => {
              onPause(!paused)
              scene.current?.setPaused(!paused)
            }}
          >
            {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
          </Button>
        </div>

        <div ref={answer} className="invisible absolute inset-0">
          <div className="wide:flex wide:flex-col wide:justify-center wide:pt-0 wide:pb-12 wide:text-left mx-auto h-full max-w-6xl px-4 pt-6 text-center sm:px-6">
            <h2 className="font-display wide:text-[clamp(4rem,8vw,7.5rem)] text-6xl leading-none">
              Dana is.
            </h2>
            <p className="wide:mx-0 wide:mt-5 wide:text-xl mx-auto mt-3 max-w-[26ch] text-lg leading-snug text-pretty">
              One tap, and everyone else knows it’s covered.
            </p>
          </div>
        </div>

        <div
          ref={finale}
          // Centred by layout, not a transform: the scene animates its transform.
          className="wide:inset-0 wide:mx-auto wide:flex wide:max-w-[56vw] wide:flex-col wide:justify-center invisible absolute inset-x-4 top-5 text-center"
        >
          <h2 className="font-display wide:text-[clamp(2.25rem,min(5.2vw,9.5svh),5.25rem)] text-[2.125rem] leading-[1.02] text-balance">
            Everybody brings something.
          </h2>
          <p className="wide:mt-3 wide:text-xl mt-2 text-lg">And the gap is easy to see.</p>
        </div>

        <span
          ref={openSeat}
          aria-hidden
          className="border-ink-tomato invisible absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-dashed"
        />
        <ul ref={labels}>
          {SEATS.map((seat) => (
            <li
              key={seat.dish}
              className="wide:w-44 invisible absolute w-[31vw] max-w-40 -translate-x-1/2 text-center"
            >
              <SeatLabel {...seat} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
