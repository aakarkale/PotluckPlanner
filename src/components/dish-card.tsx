import { Pencil, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { DishPrint } from '@/components/dish-print'
import { Button } from '@/components/ui/button'
import { CATEGORY_LABELS, type Dish } from '@/lib/types'
import { cn } from '@/lib/utils'
import { dishKindFor } from '@/print/dishes'

interface DishCardProps {
  dish: Dish
  isHost: boolean
  onClaim: (dish: Dish) => void
  onEdit: (dish: Dish) => void
  onDelete: (dish: Dish) => void
}

/** True once a dish has gone from unclaimed to claimed while on screen, whether
 *  this guest claimed it or somebody else's claim arrived with a poll. */
function useJustClaimed(claimed: boolean) {
  const [justClaimed, setJustClaimed] = useState(false)
  const before = useRef(claimed)
  useEffect(() => {
    setJustClaimed((current) => claimed && (current || !before.current))
    before.current = claimed
  }, [claimed])
  return justClaimed
}

/** One dish on the menu. Tomato means it still needs someone; blue is sorted. */
export function DishCard({ dish, isHost, onClaim, onEdit, onDelete }: DishCardProps) {
  const unclaimed = dish.broughtBy === null
  const canManage = dish.mine || isHost
  const justClaimed = useJustClaimed(!unclaimed)

  return (
    <div
      data-testid="dish-card"
      className={cn(
        'relative flex min-h-28 flex-col justify-center gap-2 overflow-hidden rounded-xl border-[1.5px] py-3.5 pr-3 pl-26 transition-colors duration-300 sm:pl-30',
        unclaimed ? 'border-unclaimed-border bg-unclaimed' : 'border-border bg-card',
      )}
    >
      {/* Half the plate runs off the edge, so the dots stay big enough to read. */}
      <DishPrint
        kind={dishKindFor(dish.name, dish.category)}
        size={132}
        className={cn(
          'absolute top-1/2 -left-12 -translate-y-1/2 sm:-left-9',
          unclaimed && 'mix-blend-multiply dark:mix-blend-normal',
        )}
      />

      <div className="flex items-start justify-between gap-1">
        <div className="min-w-0 pt-0.5">
          <p className="line-clamp-2 text-lg leading-snug font-bold text-balance break-words">
            {dish.name}
          </p>
          <p className="text-muted-foreground mt-0.5 text-sm">
            {CATEGORY_LABELS[dish.category]}, <span>Serves {dish.servings}</span>
          </p>
        </div>
        {canManage && (
          <div className="flex shrink-0">
            <Button
              variant="ghost"
              size="icon"
              className="size-9"
              aria-label={`Edit ${dish.name}`}
              onClick={() => onEdit(dish)}
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-destructive hover:text-destructive size-9"
              aria-label={`Delete ${dish.name}`}
              onClick={() => onDelete(dish)}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        )}
      </div>

      {unclaimed ? (
        <div className="flex items-center justify-between gap-2 pr-1">
          <span className="text-unclaimed-foreground text-sm font-bold">Up for grabs</span>
          <Button variant="claim" size="sm" onClick={() => onClaim(dish)}>
            Claim
          </Button>
        </div>
      ) : (
        <p className="text-muted-foreground min-w-0 truncate text-sm">
          Brought by{' '}
          <span
            className={cn(
              'text-foreground font-display inline-block text-base',
              justClaimed && 'animate-stamp',
            )}
          >
            {dish.broughtBy}
          </span>
        </p>
      )}
    </div>
  )
}
