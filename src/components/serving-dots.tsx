import { cn } from '@/lib/utils'

const MAX_DOTS = 60

/**
 * Coverage drawn as people: one dot per guest, blue once there is a serving
 * for them, a tomato ring while there is not. Big parties group guests so the
 * picture never runs past MAX_DOTS.
 */
export function ServingDots({
  servings,
  guests,
  className,
}: {
  servings: number
  guests: number
  className?: string
}) {
  if (guests <= 0) return null

  const perDot = Math.ceil(guests / MAX_DOTS)
  const total = Math.ceil(guests / perDot)
  // Round down while short, so the last dot only fills when everyone is fed.
  const fed = servings >= guests ? total : Math.min(total - 1, Math.floor(servings / perDot))

  return (
    <div className={className}>
      <div aria-hidden className="flex flex-wrap gap-1.5">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={cn(
              'size-3 rounded-full border-2 transition-colors duration-300',
              i < fed ? 'border-primary bg-primary' : 'border-ink-tomato bg-transparent',
            )}
          />
        ))}
      </div>
      <p className="text-muted-foreground mt-2 text-xs">
        {perDot === 1 ? 'One dot per guest.' : `Each dot is ${perDot} guests.`} Filled means
        there&apos;s a serving for them.
      </p>
    </div>
  )
}
