import { Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { PhotoPrint } from '@/components/photo-print'
import { Button } from '@/components/ui/button'
import { useMedia } from '@/hooks/use-media'
import { cn } from '@/lib/utils'
import brunch from '@/assets/photos/brunch.webp'
import curry from '@/assets/photos/curry.webp'
import gingerbread from '@/assets/photos/gingerbread.webp'
import skewers from '@/assets/photos/skewers.webp'
import tacos from '@/assets/photos/tacos.webp'
import turkey from '@/assets/photos/turkey.webp'

const OCCASIONS = [
  {
    name: 'Curry night',
    photo: curry,
    alt: 'Chickpea and potato curry with coriander, and a bowl of rice',
    text: 'Three curries and no rice. Better to find out on Tuesday.',
  },
  {
    name: 'Cookout',
    photo: skewers,
    alt: 'Sausages and chicken skewers on a charcoal grill',
    text: 'Someone has the grill. Someone else needs to bring the buns.',
  },
  {
    name: 'Taco night',
    photo: tacos,
    alt: 'Pulled pork tacos with tomato, avocado and sour cream',
    text: 'Everyone picks a topping. The list keeps count of the tortillas.',
  },
  {
    name: 'Brunch',
    photo: brunch,
    alt: 'Eggs benedict, toast, a skillet of eggs and two coffees on a wooden table',
    text: 'Four egg dishes so far. Somebody please say fruit.',
  },
  {
    name: 'Friendsgiving',
    photo: turkey,
    alt: 'Hands carving a roast turkey leg on a wooden board',
    text: 'One turkey, five pies, and nobody has said rolls yet.',
  },
  {
    name: 'Cookie swap',
    photo: gingerbread,
    alt: 'Hands laying out gingerbread people on sackcloth',
    text: 'A dozen each, and no two people baking the same dozen.',
  },
]

/** How long each picture stays open when they take turns. */
const TURN = 3000
/** How long the turns wait after someone picks a picture themselves. */
const PATIENCE = 5000

/**
 * Closed, a photo is ink dots. Open, it is the photograph itself.
 *
 * Nobody has to touch it. Side by side, the pictures take turns while they are
 * on screen; stacked on a phone, they open one after another with the scroll.
 */
export function Occasions() {
  const [open, setOpen] = useState(0)
  const section = useRef<HTMLElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const [near, setNear] = useState(false)
  const [visible, setVisible] = useState(false)
  const [paused, setPaused] = useState(false)

  const sideBySide = useMedia('(min-width: 64rem)') // Tailwind's `lg`
  const calm = useMedia('(prefers-reduced-motion: reduce)')
  const takesTurns = sideBySide && !calm
  const followsScroll = !sideBySide && !calm

  const pickedAt = useRef(-Infinity)
  const mouse = useRef<string>(undefined)
  const pick = (i: number) => {
    pickedAt.current = performance.now()
    setOpen(i)
  }

  // Six photos is a lot to send someone who never scrolls this far.
  useEffect(() => {
    if (!section.current) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        setNear(true)
        observer.disconnect()
      },
      { rootMargin: '600px' },
    )
    observer.observe(section.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!list.current) return
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      threshold: 0.4,
    })
    observer.observe(list.current)
    return () => observer.disconnect()
  }, [])

  // Restarts with every picture, so each one gets its full turn.
  useEffect(() => {
    if (!takesTurns || !visible || paused) return
    const timer = setInterval(() => {
      if (performance.now() - pickedAt.current < PATIENCE) return
      if (list.current?.querySelector(':focus-visible')) return
      setOpen((i) => (i + 1) % OCCASIONS.length)
    }, TURN)
    return () => clearInterval(timer)
  }, [takesTurns, visible, paused, open])

  // Goes by progress through the whole list, whose height stays the same. The
  // panels themselves move as they open, so following those would flicker.
  useEffect(() => {
    if (!followsScroll) return
    let reached = -1
    const follow = () => {
      if (!list.current) return
      const { top, height } = list.current.getBoundingClientRect()
      const at = ((window.innerHeight * 0.45 - top) / height) * OCCASIONS.length
      // A little slack, so resting on a boundary does not flip back and forth.
      if (at > reached - 0.1 && at < reached + 1.1) return
      const next = Math.min(OCCASIONS.length - 1, Math.max(0, Math.floor(at)))
      if (next === reached) return
      reached = next
      setOpen(next)
    }
    follow()
    window.addEventListener('scroll', follow, { passive: true })
    return () => window.removeEventListener('scroll', follow)
  }, [followsScroll])

  return (
    <section
      ref={section}
      // Panels above the fold change height mid-scroll; the browser must not
      // answer that by moving the page.
      className="mx-auto max-w-6xl px-4 py-16 [overflow-anchor:none] sm:px-6 sm:py-24"
    >
      <div className="flex items-end justify-between gap-4">
        <h2 className="font-display text-5xl leading-none text-balance sm:text-7xl">
          Whatever the table’s for
        </h2>
        {takesTurns && (
          <Button
            variant="outline"
            size="icon"
            aria-label={paused ? 'Play the pictures' : 'Pause the pictures'}
            onClick={() => setPaused(!paused)}
          >
            {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
          </Button>
        )}
      </div>
      {/* Side by side, room is kept for a two-line caption so the page below
          does not move with every turn. */}
      <ul ref={list} className="mt-10 flex flex-col gap-3 lg:min-h-[32rem] lg:flex-row">
        {OCCASIONS.map((occasion, i) => {
          const isOpen = i === open
          return (
            <li
              key={occasion.name}
              // A mouse resting here while the page scrolls is not choosing
              // anything, so only real movement counts.
              onPointerMove={(e) => {
                if (e.pointerType !== 'mouse' || !sideBySide) return
                const spot = `${e.clientX},${e.clientY}`
                if (mouse.current && mouse.current !== spot) pick(i)
                mouse.current = spot
              }}
              className={cn(
                'group relative min-w-0 transition-[flex-grow] duration-500 ease-out lg:basis-0',
                isOpen ? 'lg:grow-[5]' : 'lg:grow',
              )}
            >
              <div
                className={cn(
                  'bg-secondary relative overflow-hidden rounded-xl transition-[height] duration-500 ease-out lg:h-[26rem]',
                  isOpen ? 'h-72 sm:h-96' : 'h-16 sm:h-20',
                )}
              >
                {/* Fixed size and centred, so panels open like a curtain
                    instead of rescaling the picture. */}
                <div className="absolute top-1/2 left-1/2 h-72 w-[max(100%,24rem)] -translate-x-1/2 -translate-y-1/2 sm:h-96 lg:h-[26rem] lg:w-[38rem]">
                  {near && (
                    <>
                      <img
                        src={occasion.photo}
                        alt={isOpen ? occasion.alt : ''}
                        width={1120}
                        height={840}
                        className="absolute inset-0 size-full object-cover"
                      />
                      <div
                        className={cn(
                          'bg-secondary absolute inset-0 transition-opacity duration-500',
                          isOpen ? 'opacity-0' : 'opacity-100',
                        )}
                      >
                        <PhotoPrint src={occasion.photo} pitch={5} className="size-full" />
                      </div>
                    </>
                  )}
                </div>
              </div>
              <h3 className="mt-2 flex min-h-8 items-center whitespace-nowrap">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => pick(i)}
                  className={cn(
                    'cursor-pointer text-left leading-tight outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-[3px] focus-visible:after:ring-current',
                    isOpen ? 'font-display text-2xl' : 'text-lg font-bold lg:text-sm xl:text-[0.9375rem]',
                  )}
                >
                  {occasion.name}
                </button>
              </h3>
              <div
                className={cn(
                  'grid transition-[grid-template-rows,opacity,visibility] duration-500 ease-out',
                  isOpen ? 'visible grid-rows-[1fr] opacity-100' : 'invisible grid-rows-[0fr] opacity-0',
                )}
              >
                <div className="min-w-0 overflow-hidden">
                  <p className="pt-1 text-lg leading-snug text-pretty lg:w-[28rem]">
                    {occasion.text}
                  </p>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
