import { useState } from 'react'
import { DishCard } from '@/components/dish-card'
import { PlateDots } from '@/components/plate-dots'
import { coveragePercent, plateServings, plateSummary } from '@/lib/coverage'
import type { Dish } from '@/lib/types'
import { cn } from '@/lib/utils'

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
  const [guests, setGuests] = useState(12)
  const menu = MENU.map((d) => (d.broughtBy === null && claimed ? { ...d, broughtBy: 'You' } : d))
  const short = coveragePercent(plateServings(menu, guests), menu.length, guests) !== 100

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
              min={4}
              max={30}
              value={guests}
              onChange={(e) => setGuests(Number(e.target.value))}
              className="accent-primary mt-2 h-8 w-full cursor-pointer"
            />
            <p
              className={cn('mt-2 text-lg font-semibold', short && 'text-unclaimed-foreground')}
              aria-live="polite"
            >
              {plateSummary(menu, guests)}
            </p>
            <PlateDots dishes={menu} guests={guests} className="mt-4 min-h-32" />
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
