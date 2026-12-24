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

/** YYYY-MM-DD → "Sat, Aug 15, 2026" (parsed as local time, not UTC). */
export function formatEventDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00`)
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
}
