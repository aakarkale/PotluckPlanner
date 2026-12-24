/// <reference lib="dom" />
// The event cover: tap it to put the potluck in a calendar, tap the address for
// directions. What is offered depends on the device, so each one is acted out.
import { devices, expect, test, type Browser, type Page } from '@playwright/test'
import { calendarFile, directionsUrl, googleCalendarUrl } from '../src/lib/calendar'
import { detectOs, opensCalendarFiles } from '../src/lib/device'

const IPHONE = devices['iPhone 15'].userAgent
const IPHONE_CHROME =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.0.0 Mobile/15E148 Safari/604.1'
const IPHONE_INSTAGRAM =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0'
const MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'
const ANDROID = devices['Pixel 7'].userAgent
const WINDOWS =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

const PLACE = '1501 Berryessa Road, 1406, San Jose'

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const response = await fetch(`http://127.0.0.1:3002/rest/v1/rpc/potluck_${fn}`, {
    method: 'POST',
    headers: { apikey: 'test', authorization: 'Bearer test', 'content-type': 'application/json' },
    body: JSON.stringify(args),
  })
  if (!response.ok) throw new Error(await response.text())
  return (await response.json()) as T
}

let token: string
const createEvent = async (
  date: string | null,
  location: string | null = PLACE,
  time: string | null = null,
) =>
  (
    await rpc<{ slug: string }>('create_event', {
      p_token: token,
      p_name: 'Christmas 2026',
      p_date: date,
      p_location: location,
      p_description: 'Ring twice; bring a chair, please.',
      p_guest_count: 12,
      p_time: time,
    })
  ).slug

test.beforeAll(async () => {
  const session = await rpc<{ token: string }>('sign_up', {
    p_email: `calendar-${Date.now()}@example.com`,
    p_password: 'super-secret-1',
    p_name: 'Cal',
  })
  token = session.token
})

/** Opens the event on a pretend device. */
async function visit(browser: Browser, slug: string, userAgent: string, phone = false): Promise<Page> {
  const context = await browser.newContext({
    userAgent,
    ...(phone && { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }),
  })
  // Nothing here may really leave for a map or a calendar: same-tab links get a
  // stand-in page, and links to a new tab are written down instead of opened.
  await context.route(/google\.com|apple\.com/, (route) => route.fulfill({ body: 'elsewhere' }))
  await context.addInitScript(() => {
    addEventListener(
      'click',
      (event) => {
        const link = (event.target as Element).closest<HTMLAnchorElement>('a[target=_blank]')
        if (!link) return
        event.preventDefault()
        document.documentElement.dataset.newTab = link.href
      },
      true,
    )
  })
  const page = await context.newPage()
  await page.goto(`/p/${slug}`)
  await expect(page.getByTestId('event-cover')).toBeVisible()
  return page
}

const newTab = async (page: Page) =>
  new URL((await page.locator('html').getAttribute('data-new-tab'))!)

const calendarLinks = (page: Page) => page.getByRole('dialog').getByRole('link')

/** What a calendar app would be handed. */
const readFile = (page: Page, name: string) =>
  page
    .getByRole('dialog')
    .getByRole('link', { name })
    .evaluate(async (link: HTMLAnchorElement) => {
      const blob = await (await fetch(link.href)).blob()
      return { type: blob.type, text: await blob.text(), download: link.getAttribute('download') }
    })

test('on an iPhone, the card offers Apple Calendar and the address opens Apple Maps', async ({ browser }) => {
  const slug = await createEvent('2026-12-26')
  const page = await visit(browser, slug, IPHONE, true)

  // The picture, the name and the notes are all part of the button.
  for (const target of [
    page.getByTestId('header-backdrop'),
    page.getByRole('heading', { name: 'Christmas 2026' }),
    page.getByText('Ring twice'),
  ]) {
    const box = (await target.boundingBox())!
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    await expect(page.getByRole('dialog', { name: 'Add Christmas 2026 to your calendar?' })).toBeVisible()
    await page.getByRole('button', { name: 'Close' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
  }

  await page.getByRole('button', { name: /Add to calendar/ }).click()
  await expect(calendarLinks(page)).toHaveText(['Apple Calendar', 'Google Calendar'])
  const file = await readFile(page, 'Apple Calendar')
  expect(file.type).toBe('text/calendar;charset=utf-8')
  // As a download, an iPhone would save it to Files and show nothing.
  expect(file.download).toBeNull()
  const lines = file.text.replaceAll('\r\n ', '').split('\r\n')
  expect(lines).toContain('SUMMARY:Christmas 2026')
  expect(lines).toContain('DTSTART;VALUE=DATE:20261226')
  expect(lines).toContain('DTEND;VALUE=DATE:20261227')
  expect(lines).toContain('LOCATION:1501 Berryessa Road\\, 1406\\, San Jose')
  expect(lines).toContain(
    `DESCRIPTION:Ring twice\\; bring a chair\\, please.\\n\\nSee the menu or add a dish: ${page.url()}`,
  )
  await page.getByRole('button', { name: 'Close' }).click()

  const directions = page.getByRole('link', { name: `Directions to ${PLACE}` })
  const url = new URL((await directions.getAttribute('href'))!)
  expect(url.origin).toBe('https://maps.apple.com')
  expect(url.searchParams.get('daddr')).toBe(PLACE)
  // Tapping the address is for directions only.
  await directions.tap()
  await expect(page).toHaveURL(/maps\.apple\.com/)
  await page.context().close()
})

test('on Android, Google comes first and the address opens Google Maps', async ({ browser }) => {
  const slug = await createEvent('2026-12-26')
  const page = await visit(browser, slug, ANDROID, true)
  await page.getByTestId('event-cover').tap({ position: { x: 40, y: 40 } })
  await expect(calendarLinks(page)).toHaveText(['Google Calendar', 'Another calendar app'])
  expect((await readFile(page, 'Another calendar app')).download).toBe('Christmas-2026.ics')

  await page.getByRole('link', { name: 'Google Calendar' }).tap()
  const { origin, searchParams } = await newTab(page)
  expect(origin).toBe('https://calendar.google.com')
  expect(Object.fromEntries(searchParams)).toEqual({
    action: 'TEMPLATE',
    text: 'Christmas 2026',
    dates: '20261226/20261227',
    location: PLACE,
    details: `Ring twice; bring a chair, please.\n\nSee the menu or add a dish: ${page.url()}`,
  })
  await expect(page.getByRole('dialog')).toBeHidden()

  await page.getByRole('link', { name: `Directions to ${PLACE}` }).tap()
  await expect(page).toHaveURL(/www\.google\.com\/maps\/dir\/\?api=1&destination=1501/)
  await page.context().close()
})

test('with a start time, the entry is three hours on the host’s clock', async ({ browser }) => {
  const slug = await createEvent('2026-12-31', PLACE, '22:30')
  const page = await visit(browser, slug, IPHONE, true)
  await expect(page.getByTestId('event-cover')).toContainText('Thu, Dec 31, 2026, 10:30 PM')
  await page.getByRole('button', { name: /Add to calendar/ }).tap()
  await expect(page.getByRole('dialog')).toContainText(
    'Thu, Dec 31, 2026, 10:30 PM, for 3 hours, with the location and a link back to this page.',
  )
  // No "Z" and no time zone: half past ten is half past ten at the party.
  const lines = (await readFile(page, 'Apple Calendar')).text.split('\r\n')
  expect(lines).toContain('DTSTART:20261231T223000')
  expect(lines).toContain('DTEND:20270101T013000')
  expect(lines).not.toContain('TRANSP:TRANSPARENT')
  await page.getByRole('link', { name: 'Google Calendar' }).tap()
  expect((await newTab(page)).searchParams.get('dates')).toBe('20261231T223000/20270101T013000')
  await page.context().close()
})

test('a computer keeps the page open, and downloads a file', async ({ browser }) => {
  const slug = await createEvent('2026-12-26')
  const page = await visit(browser, slug, WINDOWS)
  await page.getByRole('button', { name: /Add to calendar/ }).press('Enter')
  await expect(calendarLinks(page)).toHaveText(['Google Calendar', 'Outlook or another app'])
  await expect(page.getByRole('dialog')).toBeFocused()
  const download = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Outlook or another app' }).click()
  expect((await download).suggestedFilename()).toBe('Christmas-2026.ics')

  await page.getByRole('link', { name: `Directions to ${PLACE}` }).click()
  expect((await newTab(page)).href).toContain('https://www.google.com/maps/dir/')
  await expect(page).toHaveURL(`/p/${slug}`)
  await page.context().close()
})

test('other iPhone browsers are pointed at what works there', async ({ browser }) => {
  const page = await visit(browser, await createEvent('2026-12-26'), IPHONE_CHROME, true)
  await page.getByRole('button', { name: /Add to calendar/ }).tap()
  await expect(calendarLinks(page)).toHaveText(['Google Calendar'])
  await expect(page.getByText('For Apple Calendar, open this page in Safari.')).toBeVisible()
  await page.context().close()
})

test('without a date there is nothing to add, and host buttons still work', async ({ browser }) => {
  const slug = await createEvent(null, null)
  const page = await visit(browser, slug, IPHONE, true)
  await expect(page.getByRole('button', { name: /Add to calendar/ })).toHaveCount(0)
  await page.getByTestId('event-cover').tap({ position: { x: 40, y: 40 } })
  await expect(page.getByRole('dialog')).toHaveCount(0)

  const dated = await createEvent('2026-12-26')
  await page.evaluate((value) => localStorage.setItem('potluck-session', value), token)
  await page.goto(`/p/${dated}`)
  await page.getByRole('button', { name: 'Edit potluck details' }).tap()
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await expect(page.getByRole('dialog').getByLabel('Name')).toHaveValue('Christmas 2026')
  await page.context().close()
})

test('devices are told apart', () => {
  expect([IPHONE, IPHONE_CHROME, IPHONE_INSTAGRAM, ANDROID, WINDOWS].map((ua) => detectOs(ua, 5))).toEqual(
    ['ios', 'ios', 'ios', 'android', 'other'],
  )
  // iPads introduce themselves as Macs.
  expect([detectOs(MAC, 0), detectOs(MAC, 5)]).toEqual(['mac', 'ios'])
  expect([IPHONE, MAC, ANDROID].map((ua) => opensCalendarFiles(ua, 5))).toEqual([true, true, true])
  expect([IPHONE_CHROME, IPHONE_INSTAGRAM].map((ua) => opensCalendarFiles(ua, 5))).toEqual([false, false])
})

test('calendar files survive long, accented and year-end details', () => {
  const event = {
    id: 'abc',
    name: 'Réveillon à la maison \\ 大晦日',
    date: '2026-12-31',
    time: null,
    location: null,
    description: `Première ligne\r\nBEGIN:VEVENT\n${'é'.repeat(200)}`,
    updatedAt: '2026-12-24T18:10:29.123456+00:00',
  }
  const file = calendarFile(event, 'https://potluck.test/p/abc')
  const rows = file.split('\r\n')
  expect(Math.max(...rows.map((row) => new TextEncoder().encode(row).length))).toBeLessThanOrEqual(75)
  expect(rows.filter((row) => row === 'BEGIN:VEVENT')).toHaveLength(1)
  expect(file).not.toMatch(/[^\r]\n/)
  const lines = file.replaceAll('\r\n ', '').split('\r\n')
  expect(lines).toContain('DTSTAMP:20261224T181029Z')
  expect(lines).toContain('DTEND;VALUE=DATE:20270101')
  expect(lines).toContain('SUMMARY:Réveillon à la maison \\\\ 大晦日')
  expect(lines.some((line) => line.startsWith('LOCATION'))).toBe(false)
  expect(new URL(googleCalendarUrl(event, 'x')).searchParams.get('dates')).toBe('20261231/20270101')
  expect(new URL(directionsUrl('Café & Bar #2', 'mac')).searchParams.get('daddr')).toBe('Café & Bar #2')
})
