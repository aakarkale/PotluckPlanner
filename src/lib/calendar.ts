import type { Os } from './device'
import type { PotluckEvent } from './types'

// "Add to calendar" and "Directions" are plain links made in the browser: no
// API, no key, and nothing is sent anywhere until the guest taps one. Potlucks
// have a date but no time, so they go in as all-day events.

export type CalendarEvent = Pick<
  PotluckEvent,
  'id' | 'name' | 'location' | 'description' | 'updatedAt'
> & { date: string }

const compact = (iso: string) => iso.replaceAll('-', '')

/** All-day events end on the morning after. */
function dayAfter(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + 1)
  return date.toISOString().slice(0, 10)
}

const notes = (event: CalendarEvent, link: string) =>
  [event.description, `See the menu or add a dish: ${link}`].filter(Boolean).join('\n\n')

export function googleCalendarUrl(event: CalendarEvent, link: string): string {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.name,
    dates: `${compact(event.date)}/${compact(dayAfter(event.date))}`,
    details: notes(event, link),
  })
  if (event.location) params.set('location', event.location)
  return `https://calendar.google.com/calendar/render?${params}`
}

const escapeText = (text: string) =>
  text.replace(/[\\;,]/g, '\\$&').replace(/\r\n|\r|\n/g, '\\n')

/** Calendar files wrap at 75 bytes, never inside a letter. */
function fold(line: string): string {
  const encoder = new TextEncoder()
  let folded = ''
  let width = 0
  for (const letter of line) {
    const bytes = encoder.encode(letter).length
    if (width + bytes > 75) {
      folded += '\r\n '
      width = 1
    }
    folded += letter
    width += bytes
  }
  return folded
}

/** The potluck as an .ics file, which every calendar app reads (RFC 5545). The
 *  UID stays the same, so adding it again updates it instead of doubling it. */
export function calendarFile(event: CalendarEvent, link: string): string {
  const stamp = new Date(event.updatedAt).toISOString().replace(/[-:]|\.\d+/g, '')
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Potluck//Potluck//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${event.id}@potluck`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compact(event.date)}`,
    `DTEND;VALUE=DATE:${compact(dayAfter(event.date))}`,
    `SUMMARY:${escapeText(event.name)}`,
    ...(event.location ? [`LOCATION:${escapeText(event.location)}`] : []),
    `DESCRIPTION:${escapeText(notes(event, link))}`,
    `URL:${link}`,
    'TRANSP:TRANSPARENT',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return lines.map((line) => `${fold(line)}\r\n`).join('')
}

/** Driving directions from wherever the guest is: Apple Maps on Apple devices,
 *  Google Maps (the app, when there is one) everywhere else. */
export function directionsUrl(location: string, os: Os): string {
  return os === 'ios' || os === 'mac'
    ? `https://maps.apple.com/?${new URLSearchParams({ daddr: location, dirflg: 'd' })}`
    : `https://www.google.com/maps/dir/?${new URLSearchParams({ api: '1', destination: location })}`
}
