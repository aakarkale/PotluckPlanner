import type { Dish } from '@/lib/types'
import { cn } from '@/lib/utils'

/** Dishes named before the rest become "and 4 more". */
const NAMED = 3

/**
 * One guest's plate: a dot per dish, filled by the share of guests it serves.
 * Solid blue once there is enough for everyone, a tomato ring while there is
 * not, with the dishes that run out soonest named underneath.
 */
export function PlateDots({
  dishes,
  guests,
  className,
}: {
  dishes: Pick<Dish, 'id' | 'name' | 'servings'>[]
  guests: number
  className?: string
}) {
  if (guests <= 0 || dishes.length === 0) return null

  const short = dishes.filter((d) => d.servings < guests).sort((a, b) => a.servings - b.servings)
  const more = short.length - NAMED

  return (
    <div className={className}>
      <div aria-hidden className="flex flex-wrap gap-2">
        {dishes.map((d) => {
          const share = Math.min(1, d.servings / guests)
          return (
            <span
              key={d.id}
              className={cn(
                'size-6 rounded-full border-2',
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
        One dot per dish. Full means there&apos;s enough for every guest.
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
