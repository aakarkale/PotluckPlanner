/// <reference lib="dom" />
// Deleting a potluck: only its host can, they are told what it means first, and
// they have two weeks to change their mind.
import { execFileSync } from 'node:child_process'
import { expect, test } from '@playwright/test'
import { create, type Event, openDashboard, rpc, signInAs, signUp } from './helpers'

type Deleted = Event & { purgeAt: string; dishes: { name: string; broughtBy: string | null }[] }

const addDish = (slug: string, owner: string = crypto.randomUUID(), more = {}) =>
  rpc<{ id: string }>('create_dish', {
    p_slug: slug,
    p_owner: owner,
    p_name: 'Pancakes',
    p_category: 'main',
    p_servings: 8,
    ...more,
  })

/** Looks behind the API, as nobody using the app can. */
const sql = (query: string) =>
  execFileSync('sudo', ['-u', 'postgres', 'psql', '-d', 'potluck_e2e', '-Atc', query], {
    cwd: '/',
  })
    .toString()
    .trim()

test('a host deletes from the edit form, is warned first, and can bring it all back', async ({ page, browser }) => {
  const token = await signUp()
  const event = await create(token, { p_time: '11:00', p_location: 'The park' })
  await rpc('create_dish', {
    p_slug: event.slug,
    p_owner: crypto.randomUUID(),
    p_name: 'Hot chocolate',
    p_category: 'drink',
    p_servings: 1,
  })

  const guest = await (await browser.newContext()).newPage()
  await guest.goto(`/p/${event.slug}`)
  await guest.getByRole('button', { name: 'Add a dish' }).click()
  await guest.getByLabel('Dish', { exact: true }).fill('Waffles')
  await guest.getByLabel('Servings').fill('6')
  await guest.getByRole('dialog').getByRole('button', { name: /^Add/ }).click()
  await expect(guest.getByTestId('dish-card')).toHaveCount(2)
  await expect(guest.getByLabel('Edit Waffles')).toBeVisible()

  await openDashboard(page, token)
  await expect(page.getByText('Recently deleted')).toBeHidden()
  await page.getByRole('button', { name: 'Edit Christmas Brunch' }).click()
  const form = page.getByRole('dialog', { name: 'Edit potluck' })
  await form.getByLabel('Name').fill('Half-typed name')
  await form.getByRole('button', { name: 'Delete potluck' }).click()

  const warning = page.getByRole('alertdialog', { name: 'Delete Christmas Brunch?' })
  await expect(warning).toContainText('The link stops working right away.')
  await expect(warning).toContainText('Guests don’t get a message about it')
  await expect(warning).toContainText('For 2 weeks, you can restore it')
  await expect(warning).toContainText('deleted for good')
  // The safe answer is the one under the thumb of someone who just hits Enter.
  await expect(warning.getByRole('button', { name: 'Keep it' })).toBeFocused()
  await warning.getByRole('button', { name: 'Keep it' }).click()
  await expect(warning).toBeHidden()
  await expect(form.getByLabel('Name')).toHaveValue('Half-typed name')
  await expect(guest.getByRole('heading', { name: 'Christmas Brunch' })).toBeVisible()

  await form.getByRole('button', { name: 'Delete potluck' }).click()
  await warning.getByRole('button', { name: 'Delete potluck' }).click()
  await expect(warning).toBeHidden()
  await expect(form).toBeHidden()
  await expect(page.getByTestId('event-card')).toHaveCount(0)
  await expect(page.getByText('No potlucks yet')).toBeVisible()

  // Guests lose it without reloading, and nothing of it stays on their screen.
  await expect(guest.getByText("This potluck doesn't exist")).toBeVisible()
  await expect(guest.getByText('Waffles')).toBeHidden()
  await expect(guest.getByRole('button', { name: 'Share' })).toBeHidden()

  const deleted = page.getByTestId('deleted-event-card')
  await expect(deleted).toContainText('Christmas Brunch')
  await expect(deleted).toContainText('Sat, Dec 26, 2026, 11:00 AM')
  await expect(deleted).toContainText('The park')
  const lastDay = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
  await expect(deleted).toContainText(
    `Kept until ${lastDay.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`,
  )
  await deleted.getByText('2 dishes').click()
  await expect(deleted.getByText('Waffles')).toBeVisible()
  await expect(deleted.getByText('Hot chocolate')).toBeVisible()

  await deleted.getByRole('button', { name: 'Restore Christmas Brunch' }).click()
  await expect(deleted).toHaveCount(0)
  await expect(page.getByText('Recently deleted')).toBeHidden()
  const card = page.getByTestId('event-card')
  await expect(card).toContainText('2 dishes')
  await expect(card.getByRole('link', { name: 'Open' })).toHaveAttribute('href', `/p/${event.slug}`)

  // Same link, same dishes, and the guest's own dish is still theirs.
  await expect(guest.getByRole('heading', { name: 'Christmas Brunch' })).toBeVisible()
  await expect(guest.getByTestId('dish-card')).toHaveCount(2)
  await expect(guest.getByLabel('Edit Waffles')).toBeVisible()
  await expect(guest.getByLabel('Edit Hot chocolate')).toBeHidden()
  await guest.context().close()
})

test('the event page deletes the same way and leads back to the dashboard', async ({ page }) => {
  const token = await signUp()
  const event = await create(token)
  await signInAs(page, token)
  await page.goto(`/p/${event.slug}`)
  await page.getByRole('button', { name: 'Edit potluck details' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete potluck' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete potluck' }).click()
  await expect(page).toHaveURL('/dashboard')
  await expect(page.getByTestId('deleted-event-card')).toContainText('Christmas Brunch')
  await page.goto(`/p/${event.slug}`)
  await expect(page.getByText("This potluck doesn't exist")).toBeVisible()
  await page.getByRole('link', { name: 'Go to your potlucks' }).click()
  await expect(page).toHaveURL('/dashboard')
})

test('nobody but the host ever sees editing or deleting', async ({ page, browser }) => {
  const token = await signUp()
  const event = await create(token)
  const controls = /Edit potluck details|Delete potluck|Rotate share link/

  // Another host, signed in, with potlucks of their own.
  const other = await (await browser.newContext()).newPage()
  const otherToken = await signUp()
  await create(otherToken, { p_name: 'Someone else’s' })
  await signInAs(other, otherToken)
  await other.goto(`/p/${event.slug}`)
  await expect(other.getByRole('heading', { name: 'Christmas Brunch' })).toBeVisible()
  await expect(other.getByRole('button', { name: controls })).toHaveCount(0)
  await other.goto('/dashboard')
  await expect(other.getByTestId('event-card')).toHaveCount(1)
  await expect(other.getByTestId('event-card')).toContainText('Someone else’s')
  await other.context().close()

  // The host, always, until the moment they sign out.
  await signInAs(page, token)
  await page.goto(`/p/${event.slug}`)
  await expect(page.getByRole('button', { name: controls })).toHaveCount(3)
  await page.getByRole('link', { name: /Potluck/ }).first().click()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL('/')
  // Answers are slow from here on, so anything remembered would show.
  await page.route('**/rpc/potluck_get_event', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 700))
    await route.continue()
  })
  await page.evaluate((slug) => {
    history.pushState(null, '', `/p/${slug}`)
    dispatchEvent(new PopStateEvent('popstate'))
  }, event.slug)
  await expect(page.getByText('Setting the table')).toBeVisible()
  await expect(page.getByRole('button', { name: controls })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Christmas Brunch' })).toBeVisible()
  await expect(page.getByRole('button', { name: controls })).toHaveCount(0)
})

test('nothing is deleted when it could not be kept', async ({ page }) => {
  const token = await signUp()
  const event = await create(token)
  // A database without the update that keeps deleted potlucks.
  await page.route('**/rpc/potluck_deleted_events', (route) =>
    route.fulfill({ status: 404, json: { message: 'Could not find the function' } }),
  )
  await openDashboard(page, token)
  await page.getByRole('button', { name: 'Edit Christmas Brunch' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete potluck' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete potluck' }).click()
  await expect(page.getByText('Something went wrong. Please try again.')).toBeVisible()
  await expect(page.getByRole('alertdialog')).toBeVisible()
  expect(await rpc('get_event', { p_slug: event.slug, p_owner: null })).toBeTruthy()
})

test('the database lets only the host delete, list and restore', async () => {
  const token = await signUp()
  const event = await create(token, { p_time: '11:00', p_description: 'Bring a blanket.' })
  const owner = crypto.randomUUID()
  const dish = await addDish(event.slug, owner, { p_brought_by: 'Priya' })
  const page = () => rpc<object>('get_event', { p_slug: event.slug, p_owner: owner, p_token: token })
  const before = await page()
  const args = (p_token: string | null) => ({ p_event_id: event.id, p_token })
  const strangers = [await signUp(), 'garbage', null]

  for (const stranger of strangers) {
    await expect(rpc('delete_event', args(stranger))).rejects.toThrow(/not_event_host|not_signed_in/)
  }
  await rpc('delete_event', args(token))
  await expect(rpc('delete_event', args(token))).rejects.toThrow('event_not_found')

  for (const stranger of strangers) {
    await expect(rpc('restore_event', args(stranger))).rejects.toThrow(/not_restorable|not_signed_in/)
  }
  expect(await rpc('deleted_events', { p_token: strangers[0] })).toEqual([])
  await expect(rpc('deleted_events', { p_token: 'garbage' })).rejects.toThrow('not_signed_in')
  await expect(rpc('deleted_events', { p_token: null })).rejects.toThrow('not_signed_in')

  // Out of reach for everyone, even through ids they already know.
  await expect(page()).rejects.toThrow('event_not_found')
  await expect(addDish(event.slug)).rejects.toThrow('event_not_found')
  await expect(rpc('claim_dish', { p_id: dish.id, p_owner: owner, p_name: 'Sam' })).rejects.toThrow('dish_not_found')
  await expect(rpc('update_dish', { p_id: dish.id, p_owner: owner, p_servings: 2 })).rejects.toThrow('dish_not_found')
  await expect(rpc('delete_dish', { p_id: dish.id, p_owner: owner })).rejects.toThrow('dish_not_found')
  await expect(rpc('update_event', { ...args(token), p_name: 'New' })).rejects.toThrow('event_not_found')
  await expect(rpc('rotate_slug', args(token))).rejects.toThrow('event_not_found')

  // The host sees names, never anyone's raw id.
  const list = await rpc<Deleted[]>('deleted_events', { p_token: token })
  expect(list).toHaveLength(1)
  expect(list[0]).toMatchObject({ name: 'Christmas Brunch', dishes: [{ name: 'Pancakes', broughtBy: 'Priya' }] })
  expect(JSON.stringify(list)).not.toContain(owner)
  expect(JSON.stringify(list)).not.toMatch(/owner|host_user/)

  // Back to the letter: ids, times, and whose dish is whose.
  expect(await rpc('restore_event', args(token))).toMatchObject({ slug: event.slug, time: '11:00' })
  expect(await page()).toEqual(before)
  await expect(rpc('restore_event', args(token))).rejects.toThrow('not_restorable')
})

test('two weeks later it is gone for good', async () => {
  const token = await signUp()
  const event = await create(token)
  const args = { p_event_id: event.id, p_token: token }
  await rpc('delete_event', args)
  const [{ purgeAt }] = await rpc<Deleted[]>('deleted_events', { p_token: token })
  const days = (Date.parse(purgeAt) - Date.now()) / (24 * 60 * 60 * 1000)
  expect(days).toBeGreaterThan(13.99)
  expect(days).toBeLessThan(14.01)

  const kept = `select count(*) from potluck.deleted_events where id = '${event.id}'`
  expect(sql(kept)).toBe('1')
  sql(`update potluck.deleted_events set purge_at = now() - interval '1 second' where id = '${event.id}'`)
  await expect(rpc('restore_event', args)).rejects.toThrow('not_restorable')
  // Any host opening their dashboard clears out what has expired.
  await rpc('deleted_events', { p_token: await signUp() })
  expect(sql(kept)).toBe('0')
})

test('restoring respects the limit of 25, and a refused potluck is not lost', async () => {
  const token = await signUp()
  const first = await create(token)
  const args = { p_event_id: first.id, p_token: token }
  await rpc('delete_event', args)
  const others: Event[] = []
  for (let i = 0; i < 25; i++) others.push(await create(token, { p_name: `Potluck ${i}` }))
  await expect(rpc('restore_event', args)).rejects.toThrow('event_limit_reached')
  expect(await rpc('deleted_events', { p_token: token })).toHaveLength(1)
  await rpc('delete_event', { p_event_id: others[0].id, p_token: token })
  expect(await rpc('restore_event', args)).toMatchObject({ id: first.id, slug: first.slug })
})
