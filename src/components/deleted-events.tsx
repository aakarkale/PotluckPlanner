import { ChevronDown, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useDeletedEvents, useRestoreEvent } from '@/hooks/use-potluck'
import { formatDay, formatEventDate } from '@/lib/share'
import type { DeletedEvent } from '@/lib/types'

function DeletedEventCard({ event }: { event: DeletedEvent }) {
  const restoreEvent = useRestoreEvent()
  const count = event.dishes.length

  return (
    <li data-testid="deleted-event-card" className="border-border rounded-2xl border p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-xl leading-tight break-words">{event.name}</h3>
          <div className="text-muted-foreground mt-1 text-sm">
            {event.date && <p>{formatEventDate(event.date, event.time)}</p>}
            {event.location && <p className="break-words">{event.location}</p>}
          </div>
        </div>
        <Button
          size="sm"
          variant="outline"
          aria-label={`Restore ${event.name}`}
          disabled={restoreEvent.isPending}
          onClick={() => restoreEvent.mutate(event.id)}
        >
          <Undo2 />
          Restore
        </Button>
      </div>

      <p className="mt-3 text-sm font-semibold">Kept until {formatDay(event.purgeAt)}</p>

      {count === 0 ? (
        <p className="text-muted-foreground mt-1 text-sm">No dishes</p>
      ) : (
        <details className="group mt-1 text-sm">
          <summary className="text-muted-foreground flex w-fit cursor-pointer list-none items-center gap-1 py-1 [&::-webkit-details-marker]:hidden">
            {count} {count === 1 ? 'dish' : 'dishes'}
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
          </summary>
          <ul className="mt-1 grid gap-1.5">
            {event.dishes.map((dish) => (
              <li key={dish.id} className="flex justify-between gap-3">
                <span className="min-w-0 break-words">
                  {dish.name}
                  <span className="text-muted-foreground">
                    , {dish.servings} {dish.servings === 1 ? 'serving' : 'servings'}
                  </span>
                </span>
                <span className="text-muted-foreground max-w-[40%] shrink-0 truncate">
                  {dish.broughtBy ?? 'Unclaimed'}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  )
}

/** The host's potlucks from the last two weeks of deleting. Nothing at all when
 *  there are none. */
export function DeletedEvents() {
  const { data } = useDeletedEvents()
  if (!data?.length) return null

  return (
    <section aria-labelledby="deleted-heading" className="mt-10">
      <h2 id="deleted-heading" className="font-display text-2xl">
        Recently deleted
      </h2>
      <p className="text-muted-foreground mt-1 text-sm">
        Only you can see these. Restore one and its link works again.
      </p>
      <ul className="mt-4 grid gap-3">
        {data.map((event) => (
          <DeletedEventCard key={event.id} event={event} />
        ))}
      </ul>
    </section>
  )
}
