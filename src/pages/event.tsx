import {
  CalendarDays,
  LayoutDashboard,
  Link2,
  Loader2,
  MapPin,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { useState } from 'react'
import { EmptyState } from '@/components/empty-state'
import { EventFormDialog } from '@/components/event-form-dialog'
import { Header } from '@/components/header'
import { HeaderBackdrop } from '@/components/header-backdrop'
import { OverviewView } from '@/components/overview-view'
import { TrackerView } from '@/components/tracker-view'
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/hooks/use-auth'
import {
  useDeleteEvent,
  useEvent,
  useRotateSlug,
  useUpdateEvent,
} from '@/hooks/use-potluck'
import { useTitle } from '@/hooks/use-title'
import { ApiError } from '@/lib/api'
import { Link, navigate } from '@/lib/router'
import { copyEventLink, formatEventDate } from '@/lib/share'
import type { PotluckEvent } from '@/lib/types'

function EventNotFound() {
  return (
    <main className="mx-auto max-w-2xl px-4 pt-6 pb-12">
      <EmptyState
        title="This potluck doesn't exist"
        text="The link may have been rotated by the host, or the potluck was deleted. Ask the host for a fresh link."
      >
        <Button asChild variant="outline">
          <Link to="/">Go to the home page</Link>
        </Button>
      </EmptyState>
    </main>
  )
}

/** Icon buttons that sit on the solid ink of the cover's title plate. */
const ON_INK = 'size-10 hover:bg-primary-foreground/15 hover:text-primary-foreground'

function HostControls({ event }: { event: PotluckEvent }) {
  const [editOpen, setEditOpen] = useState(false)
  const [rotateOpen, setRotateOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const updateEvent = useUpdateEvent(event.slug)
  const rotateSlug = useRotateSlug((slug) => navigate(`/p/${slug}`, { replace: true }))
  const deleteEvent = useDeleteEvent(() => navigate('/dashboard'))

  return (
    <div className="-ml-2.5 flex shrink-0 sm:-mt-1 sm:-mr-2 sm:ml-0">
      <Button
        variant="ghost"
        size="icon"
        className={ON_INK}
        aria-label="Edit potluck details"
        onClick={() => setEditOpen(true)}
      >
        <Pencil className="size-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className={ON_INK}
        aria-label="Rotate share link"
        onClick={() => setRotateOpen(true)}
      >
        <RefreshCw className="size-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className={ON_INK}
        aria-label="Delete potluck"
        onClick={() => setDeleteOpen(true)}
      >
        <Trash2 className="size-4" />
      </Button>

      <EventFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        event={event}
        pending={updateEvent.isPending}
        onSubmit={(input) =>
          updateEvent.mutate(
            { id: event.id, input },
            { onSuccess: () => setEditOpen(false) },
          )
        }
      />

      <AlertDialog open={rotateOpen} onOpenChange={setRotateOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Rotate the share link?</AlertDialogTitle>
            <AlertDialogDescription>
              A new link is minted and the current one stops working immediately. Anyone with
              the old link loses access until you share the new one.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => rotateSlug.mutate(event.id)}>
              Rotate link
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {event.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              The potluck and every dish in it are removed for everyone. This can&apos;t be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteEvent.mutate(event.id)}
            >
              Delete potluck
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

export default function EventPage({ slug }: { slug: string }) {
  const { user } = useAuth()
  const query = useEvent(slug)
  useTitle(query.data ? `${query.data.event.name} — Potluck` : undefined)

  const notFound =
    query.isError && query.error instanceof ApiError && query.error.code === 'event_not_found'

  return (
    <div className="min-h-dvh">
      <Header brandTo={user ? '/dashboard' : '/'}>
        {query.data?.event.isHost && (
          <span className="mr-1 flex items-center gap-1 text-sm font-semibold">
            <ShieldCheck className="size-4" />
            Host
          </span>
        )}
        {user && !query.data?.event.isHost && (
          <Button asChild variant="ghost" size="sm">
            <Link to="/dashboard">
              <LayoutDashboard />
              Dashboard
            </Link>
          </Button>
        )}
        {query.data && (
          <Button variant="outline" size="sm" onClick={() => copyEventLink(slug)}>
            <Link2 />
            Share
          </Button>
        )}
      </Header>

      {query.isPending ? (
        <div className="text-muted-foreground flex items-center justify-center gap-2 py-20 text-sm">
          <Loader2 className="size-4 animate-spin" />
          Setting the table…
        </div>
      ) : notFound ? (
        <EventNotFound />
      ) : query.isError ? (
        <main className="mx-auto max-w-2xl px-4 pt-6 pb-12">
          <EmptyState
            title="Couldn't reach the potluck"
            text="Check your connection. We're retrying automatically."
          />
        </main>
      ) : (
        <main className="mx-auto max-w-2xl px-4 pt-4 pb-12">
          {/* The cookbook cover: a printed picture over a solid title plate. */}
          <div className="border-primary mb-5 overflow-hidden rounded-2xl border-2">
            <HeaderBackdrop name={query.data.event.name} />
            <div className="bg-primary text-primary-foreground flex flex-col gap-x-2 gap-y-2 px-4 pt-4 pb-4 sm:flex-row sm:items-start sm:justify-between sm:px-5 sm:pb-5">
              <div className="min-w-0">
                <h1 className="font-display text-3xl leading-[1.08] text-balance break-words sm:text-4xl">
                  {query.data.event.name}
                </h1>
                {(query.data.event.date || query.data.event.location) && (
                  <div className="mt-2.5 flex flex-col gap-1 text-[0.9375rem] font-medium">
                    {query.data.event.date && (
                      <span className="flex items-center gap-2">
                        <CalendarDays className="size-4 shrink-0" />
                        {formatEventDate(query.data.event.date)}
                      </span>
                    )}
                    {query.data.event.location && (
                      <span className="flex min-w-0 items-start gap-2">
                        <MapPin className="mt-0.5 size-4 shrink-0" />
                        <span className="min-w-0 break-words">{query.data.event.location}</span>
                      </span>
                    )}
                  </div>
                )}
                {query.data.event.description && (
                  <p className="mt-3 max-w-prose text-[0.9375rem] leading-relaxed text-pretty break-words">
                    {query.data.event.description}
                  </p>
                )}
              </div>
              {query.data.event.isHost && <HostControls event={query.data.event} />}
            </div>
          </div>

          <Tabs defaultValue="tracker">
            <TabsList className="mb-3 w-full">
              <TabsTrigger value="tracker">Tracker</TabsTrigger>
              <TabsTrigger value="overview">Overview</TabsTrigger>
            </TabsList>
            <TabsContent value="tracker">
              <TrackerView
                slug={slug}
                dishes={query.data.dishes}
                isHost={query.data.event.isHost}
              />
            </TabsContent>
            <TabsContent value="overview">
              <OverviewView event={query.data.event} dishes={query.data.dishes} />
            </TabsContent>
          </Tabs>
        </main>
      )}
    </div>
  )
}
