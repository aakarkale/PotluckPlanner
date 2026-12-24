import { shortDishes, WEIGHTS } from '@/lib/coverage'
import type { Dish } from '@/lib/types'
import { cn } from '@/lib/utils'

/** Dishes named before the rest become "and 4 more". */
const NAMED = 3

/** Dot size by weight: a main is the biggest thing on the plate. */
const SIZES: Record<number, string> = { 4: 'size-7', 3: 'size-6', 2: 'size-5', 1: 'size-4' }

/**
 * One guest's plate: a dot per dish, filled by the share of guests it serves.
 * Solid blue once there is enough for everyone, a tomato ring while there is
 * not, with the dishes that will be missed most named underneath.
 */
export function PlateDots({
  dishes,
  guests,
  className,
}: {
  dishes: Pick<Dish, 'id' | 'name' | 'category' | 'servings'>[]
  guests: number
  className?: string
}) {
  if (guests <= 0 || dishes.length === 0) return null

  const short = shortDishes(dishes, guests)
  const more = short.length - NAMED

  return (
    <div className={className}>
      <div aria-hidden className="flex flex-wrap items-center gap-2">
        {dishes.map((d) => {
          const share = Math.min(1, d.servings / guests)
          return (
            <span
              key={d.id}
              className={cn(
                'rounded-full border-2',
                SIZES[WEIGHTS[d.category]],
                share === 1 ? 'border-primary' : 'border-ink-tomato',
              )}
              style={{
                background: `conic-gradient(var(--primary) ${share * 100}%, transparent 0) border-box`,
              }}
            />
          )
        })}
      </div>
      <p className="text-muted-foreground mt-2 text-xs">
        One dot per dish, biggest for mains because they count most. Full means there&apos;s enough
        for every guest.
      </p>
      {short.length > 0 && (
        <p className="mt-3 text-sm break-words" data-testid="short-dishes">
          <span className="text-unclaimed-foreground font-semibold">
            Not enough for {guests === 1 ? 'your guest' : `all ${guests} guests`}:
          </span>{' '}
          {short
            .slice(0, NAMED)
            .map((d) => `${d.name} (serves ${d.servings})`)
            .join(', ')}
          {more > 0 && ` and ${more} more`}.
        </p>
      )}
    </div>
  )
}
