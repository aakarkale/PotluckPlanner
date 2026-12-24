import { CalendarPlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { calendarFile, googleCalendarUrl, HOURS, type CalendarEvent } from '@/lib/calendar'
import { detectOs, opensCalendarFiles } from '@/lib/device'
import { formatEventDate } from '@/lib/share'

const FILE_APP = {
  ios: 'Apple Calendar',
  mac: 'Apple Calendar',
  android: 'Another calendar app',
  other: 'Outlook or another app',
}

/** The calendar file as something a link can point at. */
function useFileUrl(text: string): string {
  const [url, setUrl] = useState('')
  useEffect(() => {
    const made = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }))
    setUrl(made)
    // Phones are still reading it when the dialog closes.
    return () => void setTimeout(() => URL.revokeObjectURL(made), 60_000)
  }, [text])
  return url
}

function CalendarLinks({
  event,
  link,
  onDone,
}: {
  event: CalendarEvent
  link: string
  onDone: () => void
}) {
  const os = detectOs()
  const fileUrl = useFileUrl(calendarFile(event, link))
  const apple = os === 'ios' || os === 'mac'
  const files = opensCalendarFiles()

  // Safari on an iPhone opens the file in Calendar only when it is a plain link:
  // marked as a download, it is quietly saved to Files instead.
  const file = files && (
    <Button key="file" asChild size="lg" variant={apple ? 'default' : 'outline'}>
      <a
        href={fileUrl || undefined}
        download={os === 'ios' ? undefined : `${event.name.replace(/[^\p{L}\p{N}]+/gu, '-')}.ics`}
        onClick={onDone}
      >
        {FILE_APP[os]}
      </a>
    </Button>
  )
  const google = (
    <Button key="google" asChild size="lg" variant={apple && files ? 'outline' : 'default'}>
      <a href={googleCalendarUrl(event, link)} target="_blank" rel="noreferrer" onClick={onDone}>
        Google Calendar
      </a>
    </Button>
  )

  return (
    <div className="grid gap-2.5">
      {apple ? [file, google] : [google, file]}
      {!files ? (
        <p className="text-muted-foreground text-sm">
          For Apple Calendar, open this page in Safari.
        </p>
      ) : (
        os !== 'ios' && (
          <p className="text-muted-foreground text-sm">
            If a file downloads, open it to add the potluck.
          </p>
        )
      )}
    </div>
  )
}

export function CalendarDialog({
  event,
  link,
  open,
  onOpenChange,
}: {
  event: CalendarEvent
  link: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="outline-none"
        // Left alone, focus skips the links and lands on Close, ring and all.
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          ;(e.currentTarget as HTMLElement).focus()
        }}
      >
        <DialogHeader>
          <CalendarPlus className="mb-1 size-7" />
          <DialogTitle>Add {event.name} to your calendar?</DialogTitle>
          <DialogDescription>
            {event.time
              ? `${formatEventDate(event.date, event.time)}, for ${HOURS} hours`
              : `All day on ${formatEventDate(event.date)}`}
            , with {event.location ? 'the location and ' : ''}a link back to this page.
          </DialogDescription>
        </DialogHeader>
        <CalendarLinks event={event} link={link} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}
