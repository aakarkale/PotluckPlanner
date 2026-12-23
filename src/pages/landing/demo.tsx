import { useState } from 'react'
import { DishCard } from '@/components/dish-card'
import { ServingDots } from '@/components/serving-dots'
import type { Dish } from '@/lib/types'

const dish = (id: string, rest: Pick<Dish, 'name' | 'category' | 'servings' | 'broughtBy'>): Dish => ({
  id,
  mine: false,
  createdAt: '',
  updatedAt: '',
  ...rest,
})

const MENU: Dish[] = [
  dish('1', { name: 'Hyderabadi biryani', category: 'main', servings: 12, broughtBy: 'Priya' }),
  dish('2', { name: 'Something green, please', category: 'side', servings: 8, broughtBy: null }),
  dish('3', { name: 'Cherry pie', category: 'dessert', servings: 8, broughtBy: 'Sam' }),
]

const noop = () => {}

/** The real dish cards and coverage dots from the event page, on pretend data. */
export function Demo() {
  const [claimed, setClaimed] = useState(false)
  const [guests, setGuests] = useState(32)
  const menu = MENU.map((d) => (d.broughtBy === null && claimed ? { ...d, broughtBy: 'You' } : d))
  const servings = menu.reduce((sum, d) => sum + d.servings, 0)
  const short = Math.max(0, guests - servings)

  return (
    <section className="bg-secondary">
      <div className="mx-auto grid max-w-6xl items-start gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-2 lg:gap-16">
        <div>
          <h2 className="font-display text-4xl leading-[1.02] text-balance sm:text-6xl">
            If it’s tomato, it still needs someone.
          </h2>
          <p className="mt-4 max-w-[46ch] text-lg text-pretty">
            {claimed
              ? 'That’s all a guest ever does. The name shows up on everyone’s phone a couple of seconds later.'
              : 'This is the page your guests open. Go on, claim the green thing.'}
          </p>

          <div className="mt-10">
            <label htmlFor="demo-guests" className="flex items-baseline justify-between gap-4">
              <span className="font-semibold">Guests coming</span>
              <span className="font-display text-3xl tabular-nums">{guests}</span>
            </label>
            <input
              id="demo-guests"
              type="range"
              min={8}
              max={60}
              value={guests}
              onChange={(e) => setGuests(Number(e.target.value))}
              className="accent-primary mt-2 h-8 w-full cursor-pointer"
            />
            <p className="mt-2 text-lg font-semibold" aria-live="polite">
              {short > 0 ? (
                <span className="text-unclaimed-foreground">
                  {short} serving{short === 1 ? '' : 's'} short.
                </span>
              ) : (
                'Everyone’s covered.'
              )}
            </p>
            <ServingDots servings={servings} guests={guests} className="mt-4 min-h-28" />
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {menu.map((d) => (
            <DishCard
              key={d.id}
              dish={d}
              isHost={false}
              onClaim={() => setClaimed(true)}
              onEdit={noop}
              onDelete={noop}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
