/// <reference lib="dom" />
// A host changes a potluck's details after sharing it. The link must survive,
// guests must see it, and nothing may be lost along the way.
import { devices, expect, test, type Page } from '@playwright/test'

interface Event {
  id: string
  slug: string
  name: string
  date: string | null
  time: string | null
  location: string | null
}

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const response = await fetch(`http://127.0.0.1:3002/rest/v1/rpc/potluck_${fn}`, {
    method: 'POST',
    headers: { apikey: 'test', authorization: 'Bearer test', 'content-type': 'application/json' },
    body: JSON.stringify(args),
  })
  if (!response.ok) throw new Error(await response.text())
  return (await response.json()) as T
}

const signUp = async () =>
  (
    await rpc<{ token: string }>('sign_up', {
      p_email: `manage-${crypto.randomUUID()}@example.com`,
      p_password: 'super-secret-1',
      p_name: 'Max',
    })
  ).token

const create = (token: string, more: Record<string, unknown> = {}) =>
  rpc<Event>('create_event', { p_token: token, p_name: 'Christmas Brunch', p_date: '2026-12-26', ...more })

async function openDashboard(page: Page, token: string) {
  await page.route('**/photon.komoot.io/**', (route) =>
    route.fulfill({ json: { features: [], type: 'FeatureCollection' } }),
  )
  await page.goto('/')
  await page.evaluate((value) => localStorage.setItem('potluck-session', value), token)
  await page.goto('/dashboard')
}

test('a host edits everything from the dashboard; the shared link stays the same', async ({ page, browser }) => {
  const token = await signUp()
  const event = await create(token, { p_location: '155 Jackson St, San Francisco' })
  const guest = await browser.newPage()
  await guest.goto(`/p/${event.slug}`)
  await expect(guest.getByRole('heading', { name: 'Christmas Brunch' })).toBeVisible()

  await openDashboard(page, token)
  await page.getByRole('button', { name: 'Edit Christmas Brunch' }).click()
  const form = page.getByRole('dialog', { name: 'Edit potluck' })
  await expect(form.getByLabel('Name')).toHaveValue('Christmas Brunch')
  await expect(form.getByLabel('Date (optional)')).toHaveValue('2026-12-26')
  await expect(form.getByLabel('Time (optional)')).toHaveValue('')
  await expect(form.getByLabel('Location (optional)')).toHaveValue('155 Jackson St, San Francisco')

  await form.getByLabel('Name').fill('Boxing Day Brunch')

  // A guest adds a dish and the dashboard refreshes behind the form, which must
  // not take the host's typing with it.
  await rpc('create_dish', {
    p_slug: event.slug,
    p_owner: crypto.randomUUID(),
    p_name: 'Pancakes',
    p_category: 'main',
    p_servings: 8,
  })
  await expect(page.getByTestId('event-card')).toContainText('1 dish, 8 servings', { timeout: 10_000 })
  await expect(form.getByLabel('Name')).toHaveValue('Boxing Day Brunch')

  await form.getByLabel('Date (optional)').fill('2026-12-27')
  await form.getByLabel('Time (optional)').fill('11:00')
  await form.getByLabel('Location (optional)').fill('The park')
  await form.getByLabel('Guests expected').fill('14')
  await form.getByLabel(/Notes for guests/).fill('Bring a blanket.')
  await form.getByRole('button', { name: 'Save changes' }).click()
  await expect(form).toBeHidden()

  const card = page.getByTestId('event-card')
  await expect(card).toContainText('Boxing Day Brunch')
  await expect(card).toContainText('Sun, Dec 27, 2026, 11:00 AM')
  await expect(card).toContainText('The park')

  // The guest never reloads, and never needs a new link.
  await expect(guest.getByRole('heading', { name: 'Boxing Day Brunch' })).toBeVisible()
  await expect(guest.getByTestId('event-cover')).toContainText('Sun, Dec 27, 2026, 11:00 AM')
  await expect(guest.getByTestId('event-cover')).toContainText('The park')
  await expect(guest.getByText('Bring a blanket.')).toBeVisible()
  await expect(guest.getByText('Pancakes')).toBeVisible()
  await expect(card.getByRole('link', { name: 'Open' })).toHaveAttribute('href', `/p/${event.slug}`)
  await guest.close()
})

test('a time needs a date, and both can be taken away again', async ({ page }) => {
  const token = await signUp()
  await create(token, { p_date: null })
  await openDashboard(page, token)
  const card = page.getByTestId('event-card')
  const form = page.getByRole('dialog', { name: 'Edit potluck' })

  await card.getByRole('button', { name: /^Edit/ }).click()
  await form.getByLabel('Time (optional)').fill('18:00')
  await form.getByRole('button', { name: 'Save changes' }).click()
  // The browser points at the empty date instead of saving half an answer.
  await expect(form.getByLabel('Date (optional)')).toBeFocused()
  await form.getByLabel('Date (optional)').fill('2026-12-26')
  await form.getByRole('button', { name: 'Save changes' }).click()
  await expect(card).toContainText('Sat, Dec 26, 2026, 6:00 PM')

  await card.getByRole('button', { name: /^Edit/ }).click()
  await expect(form.getByLabel('Time (optional)')).toHaveValue('18:00')
  await form.getByLabel('Time (optional)').fill('')
  await form.getByRole('button', { name: 'Save changes' }).click()
  await expect(form).toBeHidden()
  await expect(card).toContainText('Sat, Dec 26, 2026')
  await expect(card).not.toContainText('PM')
})

test('the date and time boxes never overlap on a phone', async ({ browser }) => {
  const token = await signUp()
  for (const width of [320, 360, 390, 440]) {
    const context = await browser.newContext({
      userAgent: devices['iPhone 15'].userAgent,
      viewport: { width, height: 850 },
    })
    const page = await context.newPage()
    await openDashboard(page, token)
    await page.getByRole('button', { name: 'New potluck' }).click()
    // Measured once the dialog has stopped growing into place.
    await page.getByRole('dialog').evaluate((dialog) => Promise.all(dialog.getAnimations().map((a) => a.finished)))
    const [date, time, name] = await Promise.all(
      ['Date (optional)', 'Time (optional)', 'Name'].map(async (label) => {
        const box = page.getByRole('dialog').getByLabel(label)
        // What stops an iPhone from sizing the box itself. Chromium does not
        // have that habit, so this line is the real guard.
        if (label !== 'Name') await expect(box).toHaveCSS('appearance', 'none')
        return (await box.boundingBox())!
      }),
    )
    // Too narrow for a whole date in half a row: one above the other instead.
    if (width < 360) expect(date.y + date.height).toBeLessThan(time.y)
    else {
      expect(date.x + date.width).toBeLessThan(time.x)
      expect(date.y).toBeCloseTo(time.y, 0)
    }
    expect([date.height, time.height]).toEqual([name.height, name.height])
    expect(date.x).toBeCloseTo(name.x, 0)
    expect(time.x + time.width).toBeCloseTo(name.x + name.width, 0)
    await context.close()
  }
})

test('the database keeps times and links straight, whoever asks', async () => {
  const token = await signUp()
  const event = await create(token, { p_time: '18:00' })
  expect(event).toMatchObject({ date: '2026-12-26', time: '18:00' })
  const update = (more: Record<string, unknown>) =>
    rpc<Event>('update_event', { p_event_id: event.id, p_token: token, ...more })

  // A page opened before times existed does not know to send one.
  expect(await update({ p_name: 'Renamed', p_date: '2026-12-27', p_clear_date: false })).toMatchObject({
    name: 'Renamed',
    time: '18:00',
    slug: event.slug,
  })
  expect(await update({ p_clear_time: true })).toMatchObject({ date: '2026-12-27', time: null })
  expect(await update({ p_time: '09:15' })).toMatchObject({ time: '09:15', slug: event.slug })
  expect(await update({ p_clear_date: true })).toMatchObject({ date: null, time: null })
  await expect(update({ p_time: '09:15' })).rejects.toThrow('date_required')
  await expect(update({ p_time: '09:15', p_date: '2026-12-27', p_clear_date: true })).rejects.toThrow('date_required')
  await expect(create(token, { p_date: null, p_time: '09:15' })).rejects.toThrow('date_required')

  // Only the host, and only with a real session.
  for (const stranger of [await signUp(), 'garbage', null]) {
    await expect(
      rpc('update_event', { p_event_id: event.id, p_token: stranger, p_time: '10:00' }),
    ).rejects.toThrow(/not_event_host|not_signed_in/)
  }
})
