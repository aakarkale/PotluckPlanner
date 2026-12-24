import { toast } from 'sonner'

export function eventUrl(slug: string): string {
  return `${window.location.origin}/p/${slug}`
}

/** Has the link's picture and film printed now, so they are waiting when the
 *  link is pasted: some chat apps drop a preview that takes too long. The film
 *  is only asked about (HEAD), which prints it without spending anyone's data. */
function warmPreview(slug: string) {
  fetch(`/p/${slug}/card.png`, { priority: 'low' }).catch(() => {})
  fetch(`/p/${slug}/card.mp4`, { priority: 'low', method: 'HEAD' }).catch(() => {})
}

export async function copyEventLink(slug: string) {
  warmPreview(slug)
  try {
    await navigator.clipboard.writeText(eventUrl(slug))
    toast.success('Link copied — send it to your guests')
  } catch {
    toast.error('Could not copy the link.')
  }
}

/** "Sat, Aug 15, 2026", or "Sat, Aug 15, 2026, 6:00 PM" with a time. It is the
 *  time where the potluck is, so nobody's time zone may shift it. */
export function formatEventDate(date: string, time?: string | null): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...(time && { hour: 'numeric', minute: '2-digit' }),
    timeZone: 'UTC',
  }).format(new Date(`${date}T${time || '00:00'}Z`))
}

/** "Jan 7, 2027": the day a moment falls on, on this device's own clock. */
export function formatDay(timestamp: string): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(timestamp))
}
