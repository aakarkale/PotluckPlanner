// What a link preview may know about an event: only what any guest with the link
// can already see, minus the address and the names of who is bringing what.
// Those have no business being printed into a group chat.
import { createHash } from 'node:crypto'
import { rpc, RpcError } from '@/lib/rpc'
import type { Category, EventData } from '@/lib/types'
import { type DishKind, dishKindFor } from '@/print/dishes'

export interface SharedEvent {
  name: string
  /** ISO date (YYYY-MM-DD) or null. */
  date: string | null
  /** Start time (HH:MM) or null. */
  time: string | null
  dishes: { name: string; category: Category }[]
}

/** Stands in for a name our typefaces cannot print. */
export const INVITATION = 'You’re invited to a potluck'

/** Raise when the card's design changes, so apps fetch the new one. */
export const EDITION = '2'

/** Chat apps give up on a slow link, so a slow or paused database must not hold
 *  the preview back. They get the platform's own card instead. */
const PATIENCE = 2500

/** Looks an event up exactly as a signed-out guest would. Null when the link is
 *  dead or the database does not answer in time. */
export async function sharedEvent(slug: string): Promise<SharedEvent | null> {
  try {
    const args = { p_slug: slug, p_owner: null, p_token: null }
    const data = (await rpc('get_event', args, AbortSignal.timeout(PATIENCE))) as EventData
    return {
      name: data.event.name,
      date: data.event.date,
      time: data.event.time ?? null,
      dishes: data.dishes.map(({ name, category }) => ({ name, category })),
    }
  } catch (error) {
    if (!(error instanceof RpcError)) console.error('link preview: database unreachable', error)
    return null
  }
}

/** The dishes to serve on an event's card: up to five different ones that people
 *  have actually added. */
export function servedKinds({ dishes }: SharedEvent): DishKind[] {
  return [...new Set(dishes.map((dish) => dishKindFor(dish.name, dish.category)))].slice(0, 5)
}

/** Changes whenever the card would look different, and never otherwise. Apps
 *  remember a picture by its address, so this goes in the address. */
export function version(event: SharedEvent): string {
  const past = event.date !== null && isPast(event.date)
  const parts = [EDITION, event.name, event.date, past, servedKinds(event)]
  if (event.time) parts.push(event.time)
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 10)
}

/** Letters our two typefaces can print, matching the ranges in index.css. */
const UNPRINTABLE =
  /[^\u0020-\u007e\u00a0-\u024f\u02bb\u02bc\u02c6\u02da\u02dc\u1e00-\u1eff\u2010-\u2026\u2030\u2039\u203a\u20a0-\u20bf\u2122\u2212]/u

/** Emoji and other symbols are dropped; a name written in a script we have no
 *  type for comes back empty rather than as a row of boxes. */
export function printable(text: string): string {
  const letters = text.normalize('NFC').match(/\p{L}/gu) ?? []
  if (letters.some((letter) => UNPRINTABLE.test(letter))) return ''
  return Array.from(text.normalize('NFC'))
    .filter((character) => !UNPRINTABLE.test(character))
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
}

/** "Saturday, July 4", or "Sat, Jul 4, 6:00 PM": with a time, the long form
 *  would push the rest of the card's line off its edge. */
export function formatWhen({ date, time }: Pick<SharedEvent, 'date' | 'time'>): string {
  if (!date) return ''
  const width = time ? 'short' : 'long'
  return new Intl.DateTimeFormat('en-US', {
    weekday: width,
    month: width,
    day: 'numeric',
    ...(time && { hour: 'numeric', minute: '2-digit' }),
    timeZone: 'UTC',
  })
    .format(new Date(`${date}T${time ?? '00:00'}Z`))
    .replaceAll('\u202f', ' ')
}

/** True once the date is over everywhere on Earth. */
export function isPast(iso: string, now = Date.now()): boolean {
  return now > Date.parse(`${iso}T00:00:00Z`) + 36 * 60 * 60 * 1000
}
