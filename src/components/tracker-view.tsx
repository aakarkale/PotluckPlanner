import { Plus } from 'lucide-react'
import { useState } from 'react'
import { ClaimDialog } from '@/components/claim-dialog'
import { DishCard } from '@/components/dish-card'
import { DishFormDialog } from '@/components/dish-form-dialog'
import { EmptyState } from '@/components/empty-state'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  useClaimDish,
  useCreateDish,
  useDeleteDish,
  useUpdateDish,
} from '@/hooks/use-potluck'
import type { DishInput } from '@/lib/api'
import { setDisplayName } from '@/lib/identity'
import { CATEGORIES, CATEGORY_PLURAL_LABELS, type Category, type Dish } from '@/lib/types'
import { cn } from '@/lib/utils'

type Filter = 'all' | 'unclaimed' | Category

interface TrackerViewProps {
  slug: string
  dishes: Dish[]
  isHost: boolean
}

export function TrackerView({ slug, dishes, isHost }: TrackerViewProps) {
  const [filter, setFilter] = useState<Filter>('all')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Dish | undefined>(undefined)
  const [claiming, setClaiming] = useState<Dish | null>(null)
  const [deleting, setDeleting] = useState<Dish | null>(null)

  const createDish = useCreateDish(slug)
  const updateDish = useUpdateDish(slug)
  const claimDish = useClaimDish(slug)
  const deleteDish = useDeleteDish(slug)

  const unclaimedCount = dishes.filter((d) => d.broughtBy === null).length
  const filtered = dishes.filter((d) => {
    if (filter === 'all') return true
    if (filter === 'unclaimed') return d.broughtBy === null
    return d.category === filter
  })

  const filters: { value: Filter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'unclaimed', label: unclaimedCount > 0 ? `Unclaimed (${unclaimedCount})` : 'Unclaimed' },
    ...CATEGORIES.map((c) => ({ value: c as Filter, label: CATEGORY_PLURAL_LABELS[c] })),
  ]

  const submitForm = (input: DishInput) => {
    if (editing) {
      updateDish.mutate(
        { id: editing.id, input },
        { onSuccess: () => setFormOpen(false) },
      )
    } else {
      createDish.mutate(input, { onSuccess: () => setFormOpen(false) })
    }
  }

  const claim = (dish: Dish, name: string) => {
    setDisplayName(name)
    claimDish.mutate({ id: dish.id, name }, { onSuccess: () => setClaiming(null) })
  }

  return (
    <div className="flex flex-col gap-4">
      <Button
        size="lg"
        className="w-full"
        onClick={() => {
          setEditing(undefined)
          setFormOpen(true)
        }}
      >
        <Plus />
        Add a dish
      </Button>

      <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex w-max gap-1.5">
          {filters.map((f) => (
            <button
              key={f.value}
              type="button"
              aria-pressed={filter === f.value}
              onClick={() => setFilter(f.value)}
              className={cn(
                'focus-visible:ring-ring/50 rounded-full border-[1.5px] px-3.5 py-2 text-sm font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px]',
                filter === f.value
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border hover:border-primary',
                f.value === 'unclaimed' &&
                  unclaimedCount > 0 &&
                  filter !== 'unclaimed' &&
                  'border-unclaimed-border text-unclaimed-foreground',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        dishes.length === 0 ? (
          <EmptyState
            title="No dishes yet"
            text="Add the first dish, or share the link so friends can pitch in."
          />
        ) : filter === 'unclaimed' ? (
          <EmptyState title="Nothing left to claim" text="Every dish has a name on it." />
        ) : (
          <EmptyState title="Nothing here yet" text="No dishes match this filter." />
        )
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((dish) => (
            <DishCard
              key={dish.id}
              dish={dish}
              isHost={isHost}
              onClaim={setClaiming}
              onEdit={(d) => {
                setEditing(d)
                setFormOpen(true)
              }}
              onDelete={setDeleting}
            />
          ))}
        </div>
      )}

      <DishFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        dish={editing}
        pending={createDish.isPending || updateDish.isPending}
        onSubmit={submitForm}
      />

      <ClaimDialog
        dish={claiming}
        onOpenChange={(open) => {
          if (!open) setClaiming(null)
        }}
        pending={claimDish.isPending}
        onClaim={claim}
      />

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleting?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the dish for everyone. It can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deleting) deleteDish.mutate(deleting.id)
                setDeleting(null)
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
