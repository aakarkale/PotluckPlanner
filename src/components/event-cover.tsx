import { CalendarPlus, MapPin } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { CalendarDialog } from '@/components/calendar-dialog'
import { HeaderBackdrop } from '@/components/header-backdrop'
import { directionsUrl } from '@/lib/calendar'
import { detectOs } from '@/lib/device'
import { eventUrl, formatEventDate } from '@/lib/share'
import type { PotluckEvent } from '@/lib/types'
import { cn } from '@/lib/utils'

const UNDERLINE = 'underline decoration-1 underline-offset-4'

/** An address that opens the phone's own maps app with the route ready. */
function Directions({ location }: { location: string }) {
  const os = detectOs()
  const phone = os === 'ios' || os === 'android'
  return (
    <a
      href={directionsUrl(location, os)}
      // A phone switches to its maps app; a computer should keep this page open.
      target={phone ? undefined : '_blank'}
      rel="noreferrer"
      className="focus-visible:ring-primary-foreground relative z-10 -mx-2 -mb-2 flex w-fit min-w-0 items-start gap-2 rounded-lg px-2 py-2 outline-none focus-visible:ring-2"
    >
      <MapPin className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0 break-words">
        <span className="sr-only">Directions to </span>
        <span className={UNDERLINE}>{location}</span>
      </span>
    </a>
  )
}

/**
 * The cookbook cover: a printed picture over a solid title plate. Tapping it
 * anywhere offers to put the potluck in a calendar. The date is the real button,
 * stretched over the card; the address and the host's controls sit above it.
 */
export function EventCover({ event, children }: { event: PotluckEvent; children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const { date } = event

  return (
    <div
      data-testid="event-cover"
      className="border-primary relative mb-5 overflow-hidden rounded-2xl border-2"
    >
      <HeaderBackdrop name={event.name} />
      <div className="bg-primary text-primary-foreground flex flex-col gap-x-2 gap-y-2 px-4 pt-4 pb-4 sm:flex-row sm:items-start sm:justify-between sm:px-5 sm:pb-5">
        <div className="min-w-0">
          <h1 className="font-display text-3xl leading-[1.08] text-balance break-words sm:text-4xl">
            {event.name}
          </h1>
          {(date || event.location) && (
            <div className="mt-2.5 flex flex-col text-[0.9375rem] font-medium">
              {date && (
                <button
                  type="button"
                  onClick={() => setOpen(true)}
                  className="focus-visible:after:ring-primary-foreground flex cursor-pointer items-start gap-2 text-left outline-none after:absolute after:inset-0 after:rounded-[14px] focus-visible:after:ring-4 focus-visible:after:ring-inset"
                >
                  <CalendarPlus className="mt-0.5 size-4 shrink-0" />
                  <span>
                    <span className="mr-2">{formatEventDate(date, event.time)}</span>{' '}
                    <span className={cn(UNDERLINE, 'whitespace-nowrap')}>Add to calendar</span>
                  </span>
                </button>
              )}
              {event.location && <Directions location={event.location} />}
            </div>
          )}
          {event.description && (
            <p className="mt-3 max-w-prose text-[0.9375rem] leading-relaxed text-pretty break-words">
              {event.description}
            </p>
          )}
        </div>
        {children && <div className="relative z-10 w-fit shrink-0">{children}</div>}
      </div>
      {date && (
        <CalendarDialog
          event={{ ...event, date }}
          link={eventUrl(event.slug)}
          open={open}
          onOpenChange={setOpen}
        />
      )}
    </div>
  )
}
