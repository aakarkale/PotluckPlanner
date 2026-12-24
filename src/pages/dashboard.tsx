import { KeyRound, Link2, Loader2, LogOut, Pencil, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { DishPrint } from '@/components/dish-print'
import { EmptyState } from '@/components/empty-state'
import { EventFormDialog } from '@/components/event-form-dialog'
import { Header } from '@/components/header'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth, useChangePassword, useSignOut } from '@/hooks/use-auth'
import { useCreateEvent, useMyEvents, useUpdateEvent } from '@/hooks/use-potluck'
import { useTitle } from '@/hooks/use-title'
import { coveragePercent } from '@/lib/coverage'
import { Link, navigate } from '@/lib/router'
import { copyEventLink, formatEventDate } from '@/lib/share'
import type { PotluckEventSummary } from '@/lib/types'
import { cn } from '@/lib/utils'
import { coverDishes } from '@/print/covers'

function ChangePasswordDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const changePassword = useChangePassword(() => onOpenChange(false))

  useEffect(() => {
    if (open) {
      setCurrent('')
      setNext('')
    }
  }, [open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change password</DialogTitle>
          <DialogDescription>Every other signed-in device will be signed out.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!changePassword.isPending) changePassword.mutate({ current, next })
          }}
          className="grid gap-4"
        >
          <div className="grid gap-2">
            <Label htmlFor="pw-current">Current password</Label>
            <Input
              id="pw-current"
              type="password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              autoComplete="current-password"
              autoFocus
              required
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="pw-new">New password</Label>
            <Input
              id="pw-new"
              type="password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
              placeholder="At least 8 characters"
              autoComplete="new-password"
              minLength={8}
              required
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={changePassword.isPending}>
              Change password
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function EventCard({ event }: { event: PotluckEventSummary }) {
  const coverage = coveragePercent(event.plates, event.guestCount)
  const [editOpen, setEditOpen] = useState(false)
  const updateEvent = useUpdateEvent(event.slug)

  return (
    <div
      data-testid="event-card"
      className="border-primary relative overflow-hidden rounded-2xl border-2 py-5 pr-4 pl-28 sm:pr-5 sm:pl-44"
    >
      <DishPrint
        kind={coverDishes(event.name)[1]}
        size={184}
        className="absolute top-1/2 -left-24 -translate-y-1/2 sm:-left-10"
      />

      <Link
        to={`/p/${event.slug}`}
        className="font-display line-clamp-2 text-2xl leading-tight break-words underline-offset-4 hover:underline"
      >
        {event.name}
      </Link>
      <div className="text-muted-foreground mt-1 text-sm">
        {event.date && <p>{formatEventDate(event.date, event.time)}</p>}
        {event.location && <p className="truncate">{event.location}</p>}
      </div>

      <p className="mt-3 text-sm font-semibold">
        {event.dishCount} {event.dishCount === 1 ? 'dish' : 'dishes'}, {event.totalServings}{' '}
        {event.totalServings === 1 ? 'serving' : 'servings'}
        {event.unclaimedCount > 0 && (
          <span className="text-unclaimed-foreground">, {event.unclaimedCount} unclaimed</span>
        )}
      </p>
      {coverage !== null && (
        <div className="mt-2 flex items-center gap-2.5">
          <div
            aria-hidden
            className={cn(
              'h-3 min-w-0 flex-1 overflow-hidden rounded-full border-2',
              coverage >= 100 ? 'border-primary' : 'border-ink-tomato',
            )}
          >
            <div className="bg-primary h-full" style={{ width: `${coverage}%` }} />
          </div>
          <span className="text-sm font-semibold tabular-nums">{coverage}% covered</span>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button asChild size="sm">
          <Link to={`/p/${event.slug}`}>Open</Link>
        </Button>
        <Button
          size="sm"
          variant="outline"
          aria-label={`Edit ${event.name}`}
          onClick={() => setEditOpen(true)}
        >
          <Pencil />
          Edit
        </Button>
        <Button size="sm" variant="outline" onClick={() => copyEventLink(event.slug)}>
          <Link2 />
          Copy link
        </Button>
      </div>

      <EventFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        event={event}
        pending={updateEvent.isPending}
        onSubmit={(input) =>
          updateEvent.mutate({ id: event.id, input }, { onSuccess: () => setEditOpen(false) })
        }
      />
    </div>
  )
}

export default function DashboardPage() {
  const { user, isPending } = useAuth()
  const events = useMyEvents(user !== null)
  const [createOpen, setCreateOpen] = useState(false)
  const [passwordOpen, setPasswordOpen] = useState(false)
  const signOut = useSignOut(() => navigate('/'))
  const createEvent = useCreateEvent((slug) => {
    setCreateOpen(false)
    navigate(`/p/${slug}`)
  })

  useTitle('Your potlucks — Potluck')

  // Route guard: this page is for signed-in hosts.
  useEffect(() => {
    if (!isPending && !user) navigate('/signin', { replace: true })
  }, [isPending, user])

  if (isPending || !user) {
    return (
      <div className="min-h-dvh">
        <Header />
        <div className="text-muted-foreground flex items-center justify-center gap-2 py-20 text-sm">
          <Loader2 className="size-4 animate-spin" />
          Loading…
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh">
      <Header brandTo="/dashboard">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Change password"
          onClick={() => setPasswordOpen(true)}
        >
          <KeyRound className="size-5" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => signOut.mutate()}
          disabled={signOut.isPending}
        >
          <LogOut />
          Sign out
        </Button>
      </Header>

      <main className="mx-auto max-w-2xl px-4 pt-6 pb-12">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          <div className="min-w-0">
            <h1 className="font-display text-4xl leading-none sm:text-5xl">Your potlucks</h1>
            <p className="text-muted-foreground mt-2 truncate">Signed in as {user.name}</p>
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus />
            New potluck
          </Button>
        </div>

        {events.isPending ? (
          <div className="text-muted-foreground flex items-center justify-center gap-2 py-16 text-sm">
            <Loader2 className="size-4 animate-spin" />
            Loading your potlucks…
          </div>
        ) : events.isError ? (
          <EmptyState
            title="Couldn't load your potlucks"
            text="Check your connection. We're retrying automatically."
          />
        ) : events.data.length === 0 ? (
          <EmptyState
            title="No potlucks yet"
            text="Create your first one and you'll get a link your guests can open without signing up."
          >
            <Button size="lg" onClick={() => setCreateOpen(true)}>
              <Plus />
              Create a potluck
            </Button>
          </EmptyState>
        ) : (
          <div className="flex flex-col gap-4">
            {events.data.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        )}
      </main>

      <EventFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        pending={createEvent.isPending}
        onSubmit={(input) => createEvent.mutate(input)}
      />
      <ChangePasswordDialog open={passwordOpen} onOpenChange={setPasswordOpen} />
    </div>
  )
}
