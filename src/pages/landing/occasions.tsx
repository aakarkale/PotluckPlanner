import { useEffect, useRef, useState } from 'react'
import { PhotoPrint } from '@/components/photo-print'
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

/** Closed, a photo is ink dots. Open, it is the photograph itself. */
export function Occasions() {
  const [open, setOpen] = useState(0)
  const section = useRef<HTMLElement>(null)
  const [near, setNear] = useState(false)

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

  return (
    <section ref={section} className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
      <h2 className="font-display text-5xl leading-none text-balance sm:text-7xl">
        Whatever the table’s for
      </h2>
      <ul className="mt-10 flex flex-col gap-3 lg:flex-row">
        {OCCASIONS.map((occasion, i) => {
          const isOpen = i === open
          return (
            <li
              key={occasion.name}
              onPointerEnter={(e) => e.pointerType === 'mouse' && setOpen(i)}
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
                          'absolute inset-0 transition-opacity duration-500',
                          isOpen ? 'opacity-0' : 'opacity-100',
                        )}
                      >
                        <PhotoPrint src={occasion.photo} pitch={5} className="size-full" />
                      </div>
                    </>
                  )}
                </div>
              </div>
              <h3 className="mt-2">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(i)}
                  className={cn(
                    'cursor-pointer text-left leading-tight outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-[3px] focus-visible:after:ring-current',
                    isOpen ? 'font-display text-2xl' : 'text-lg font-bold lg:text-sm xl:text-[0.9375rem]',
                  )}
                >
                  {occasion.name}
                </button>
              </h3>
              {isOpen && (
                <p className="animate-in fade-in mt-1 text-lg leading-snug text-pretty duration-500 lg:w-[30rem] lg:max-w-full">
                  {occasion.text}
                </p>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
