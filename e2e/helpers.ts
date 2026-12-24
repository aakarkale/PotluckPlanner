/// <reference lib="dom" />
// Shared by tests that set things up through the API instead of the screens.
import type { Page } from '@playwright/test'

export interface Event {
  id: string
  slug: string
  name: string
  date: string | null
  time: string | null
  location: string | null
}

export async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const response = await fetch(`http://127.0.0.1:3002/rest/v1/rpc/potluck_${fn}`, {
    method: 'POST',
    headers: { apikey: 'test', authorization: 'Bearer test', 'content-type': 'application/json' },
    body: JSON.stringify(args),
  })
  if (!response.ok) throw new Error(await response.text())
  return (response.status === 204 ? undefined : await response.json()) as T
}

/** A new host's session token. */
export const signUp = async () =>
  (
    await rpc<{ token: string }>('sign_up', {
      p_email: `host-${crypto.randomUUID()}@example.com`,
      p_password: 'super-secret-1',
      p_name: 'Max',
    })
  ).token

export const create = (token: string, more: Record<string, unknown> = {}) =>
  rpc<Event>('create_event', { p_token: token, p_name: 'Christmas Brunch', p_date: '2026-12-26', ...more })

export async function signInAs(page: Page, token: string) {
  await page.route('**/photon.komoot.io/**', (route) =>
    route.fulfill({ json: { features: [], type: 'FeatureCollection' } }),
  )
  await page.goto('/signin')
  await page.evaluate((value) => localStorage.setItem('potluck-session', value), token)
}

export async function openDashboard(page: Page, token: string) {
  await signInAs(page, token)
  await page.goto('/dashboard')
}
