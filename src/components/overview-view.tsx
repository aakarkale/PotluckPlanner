import { Check, Pencil, X } from 'lucide-react'
import { useState } from 'react'
import { ServingDots } from '@/components/serving-dots'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useSetGuestCount } from '@/hooks/use-potluck'
import { CATEGORIES, CATEGORY_PLURAL_LABELS, type Dish, type PotluckEvent } from '@/lib/types'
import { cn } from '@/lib/utils'

interface OverviewViewProps {
  event: PotluckEvent
  dishes: Dish[]
}

/** One line of the recipe's facts: label, dotted leader, value. */
function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div
      className="flex min-h-13 items-center gap-3 py-1.5"
      data-testid={`stat-${label.toLowerCase().replace(/\s+/g, '-')}`}
    >
      <span className="font-semibold">{label}</span>
      <span aria-hidden className="border-border mt-2 min-w-4 flex-1 border-b-2 border-dotted" />
      {children}
    </div>
  )
}

export function OverviewView({ event, dishes }: OverviewViewProps) {
  const setGuestCount = useSetGuestCount(event.slug)
  const [editingGuests, setEditingGuests] = useState(false)
  const [draft, setDraft] = useState('')

  const totalItems = dishes.length
  const totalServings = dishes.reduce((sum, d) => sum + d.servings, 0)
  const { guestCount } = event
  const coverage = guestCount > 0 ? Math.round((totalServings / guestCount) * 100) : null
  const shortBy = Math.max(0, guestCount - totalServings)

  const startEditing = () => {
    setDraft(String(guestCount))
    setEditingGuests(true)
  }

  const saveGuests = () => {
    const n = Number.parseInt(draft, 10)
    if (Number.isInteger(n) && n >= 0 && n <= 9999 && n !== guestCount) {
      setGuestCount.mutate({ id: event.id, guestCount: n })
    }
    setEditingGuests(false)
  }

  return (
    <div className="flex flex-col gap-8 pt-2">
      <section data-testid="stat-coverage">
        <h2 className="font-semibold">Coverage</h2>
        <p
          className={cn(
            'font-display mt-1 text-7xl leading-none tabular-nums',
            shortBy > 0 && 'text-unclaimed-foreground',
          )}
        >
          {coverage === null ? '—' : `${coverage}%`}
        </p>
        <p className="mt-2 text-lg">
          {coverage === null
            ? event.isHost
              ? 'Set a guest count to see who is covered.'
              : 'No guest count yet.'
            : shortBy > 0
              ? `${shortBy} serving${shortBy === 1 ? '' : 's'} short.`
              : "Everyone's covered."}
        </p>
        <ServingDots servings={totalServings} guests={guestCount} className="mt-5" />
      </section>

      <section>
        <Fact label="Total Items">
          <span className="font-display text-2xl tabular-nums">{totalItems}</span>
        </Fact>
        <Fact label="Total Servings">
          <span className="font-display text-2xl tabular-nums">{totalServings}</span>
        </Fact>
        <Fact label="Guest Count">
          {editingGuests && event.isHost ? (
            <form
              className="flex items-center gap-1"
              onSubmit={(e) => {
                e.preventDefault()
                saveGuests()
              }}
            >
              <Input
                type="number"
                inputMode="numeric"
                min={0}
                max={9999}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                className="h-10 w-20 px-2.5 text-lg font-semibold"
                aria-label="Guest count"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setEditingGuests(false)
                }}
              />
              <Button type="submit" size="icon" aria-label="Save guest count">
                <Check className="size-4.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Cancel"
                onClick={() => setEditingGuests(false)}
              >
                <X className="size-4.5" />
              </Button>
            </form>
          ) : (
            <span className="flex items-center gap-1">
              <span className="font-display text-2xl tabular-nums">{guestCount}</span>
              {event.isHost && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Edit guest count"
                  onClick={startEditing}
                >
                  <Pencil className="size-4" />
                </Button>
              )}
            </span>
          )}
        </Fact>
      </section>

      <section>
        <h2 className="font-display text-2xl">What&apos;s on the menu</h2>
        <div className="mt-3 flex flex-col gap-4">
          {CATEGORIES.map((category) => {
            const items = dishes.filter((d) => d.category === category)
            const servings = items.reduce((sum, d) => sum + d.servings, 0)
            const share = totalServings > 0 ? (servings / totalServings) * 100 : 0
            return (
              <div key={category}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">{CATEGORY_PLURAL_LABELS[category]}</span>
                  <span className="text-muted-foreground text-sm tabular-nums">
                    {items.length === 0
                      ? 'Nothing yet'
                      : `${items.length} ${items.length === 1 ? 'item' : 'items'}, ${servings} ${
                          servings === 1 ? 'serving' : 'servings'
                        }`}
                  </span>
                </div>
                <div className="border-border mt-1.5 h-3 border-b-[1.5px]">
                  <div
                    className="text-primary tint-dots h-full transition-[width] duration-300"
                    style={{ width: `${share}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
