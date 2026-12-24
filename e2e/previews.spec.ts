/// <reference lib="dom" />
// Link previews: what a chat app gets when somebody pastes a Potluck link. The
// functions run here exactly as built, against the same local database as the
// rest of the suite.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'

type Handler = (request: Request) => Promise<Response>
const ROOT = path.resolve(import.meta.dirname, '..')
const load = (name: string) =>
  import(path.join(ROOT, 'dist-previews', `${name}.js`)) as Promise<{ GET: Handler; HEAD: Handler }>

const MESSAGES =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_11_1) AppleWebKit/601.2.4 (KHTML, like Gecko) Version/9.0.1 Safari/601.2.4 facebookexternalhit/1.1 Facebot Twitterbot/1.0'
const SLACK = 'Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)'

const page = async (url: string, agent = MESSAGES) => {
  const headers = { 'user-agent': agent, 'x-forwarded-host': 'potluck.test' }
  const response = await (await load('page')).GET(new Request(`http://localhost${url}`, { headers }))
  return { status: response.status, html: await response.text() }
}
const card = async (url: string, headers: Record<string, string> = {}, method: 'GET' | 'HEAD' = 'GET') =>
  (await load('files'))[method](new Request(new URL(url, 'http://localhost'), { headers, method }))

/** The value of a tag, with its character codes turned back into letters. */
const tag = (html: string, name: string) =>
  html
    .match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`))?.[1]
    ?.replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))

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
  name: string,
  date: string | null = '2099-07-04',
  time: string | null = null,
): Promise<string> => {
  const event = await rpc<{ slug: string }>('create_event', {
    p_token: token,
    p_name: name,
    p_date: date,
    p_location: '14 Secret Garden Lane',
    p_description: 'Gate code 4321',
    p_guest_count: 12,
    p_time: time,
  })
  return event.slug
}
const addDish = (slug: string, name: string, broughtBy: string | null = null) =>
  rpc('create_dish', {
    p_slug: slug,
    p_owner: '00000000-0000-4000-8000-000000000001',
    p_name: name,
    p_category: 'main',
    p_servings: 4,
    p_brought_by: broughtBy,
  })

test.beforeAll(async () => {
  const session = await rpc<{ token: string }>('sign_up', {
    p_email: `preview-host-${Date.now()}@example.com`,
    p_password: 'super-secret-1',
    p_name: 'Preview Host',
  })
  token = session.token
})

test('an event link introduces the event and keeps the rest private', async () => {
  const name = `Priya's "Big" <b>Diwali</b> & $& Dinner`
  const slug = await createEvent(name)
  await addDish(slug, 'Samosas', 'Arjun Mehta')
  const { status, html } = await page(`/p/${slug}`)

  expect(status).toBe(200)
  expect(tag(html, 'og:title')).toBe(name)
  expect(tag(html, 'og:description')).toContain('Saturday, July 4')
  expect(tag(html, 'og:url')).toBe(`https://potluck.test/p/${slug}`)
  expect(tag(html, 'og:image')).toMatch(new RegExp(`^https://potluck\\.test/p/${slug}/card\\.png\\?v=`))
  expect(tag(html, 'og:video')).toMatch(new RegExp(`^https://potluck\\.test/p/${slug}/card\\.mp4\\?v=`))
  expect(tag(html, 'robots')).toBe('noindex')
  // The name is text, never markup, and the page is still the whole app.
  expect(html).not.toContain('<b>Diwali')
  expect(html).toContain('<div id="root"></div>')
  expect(html.match(/property="og:title"/g)).toHaveLength(1)

  for (const secret of ['Secret Garden', '4321', 'Arjun', 'Preview Host', 'preview-host-']) {
    expect(html).not.toContain(secret)
  }
})

test('a start time is on the card, and changing it makes a new one', async () => {
  const slug = await createEvent('Taco Tuesday', '2099-09-23', '22:30')
  const before = (await page(`/p/${slug}`)).html
  expect(tag(before, 'og:description')).toMatch(/^Wed, Sep 23, 10:30 PM\. /)
  const [event] = await rpc<{ id: string }[]>('my_events', { p_token: token })
  await rpc('update_event', { p_event_id: event.id, p_token: token, p_time: '18:00' })
  const after = (await page(`/p/${slug}`)).html
  expect(tag(after, 'og:description')).toMatch(/^Wed, Sep 23, 6:00 PM\. /)
  expect(tag(after, 'og:image')).not.toBe(tag(before, 'og:image'))
})

test('Slack and Discord get the moving picture, everyone else a still and a film', async () => {
  const slack = await page('/', SLACK)
  expect(tag(slack.html, 'og:image')).toContain('/card.gif')
  expect(tag(slack.html, 'og:video')).toBeUndefined()

  const whatsapp = await page('/', 'WhatsApp/2.23.20.0')
  expect(tag(whatsapp.html, 'og:image')).toContain('https://potluck.test/card.png')
  expect(tag(whatsapp.html, 'og:video')).toContain('https://potluck.test/card.mp4')
  expect(tag(whatsapp.html, 'robots')).toBeUndefined()
})

test('the still is a full-size picture WhatsApp will accept', async () => {
  const slug = await createEvent('Taco Night')
  const { html } = await page(`/p/${slug}`)
  const response = await card(tag(html, 'og:image')!)
  const file = Buffer.from(await response.arrayBuffer())

  expect(response.headers.get('content-type')).toBe('image/png')
  expect(file.toString('latin1', 1, 4)).toBe('PNG')
  expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([1200, 630])
  expect(file.length).toBeLessThan(300_000)
})

test('words stay clear of the sides, which some apps trim', async ({ page: browser }) => {
  // The longest line of a date, and a title that fills both of its lines.
  const slug = await createEvent('Neighbourhood get-together, bring a chair and an umbrella', '2099-09-23')
  const timed = await createEvent('Friendsgiving', '2099-09-23', '22:30')
  await browser.goto('/favicon.svg')
  const pictures = await Promise.all(
    [slug, timed].map(async (s) => tag((await page(`/p/${s}`)).html, 'og:image')!),
  )
  for (const url of ['/card.png', ...pictures]) {
    const file = Buffer.from(await (await card(url)).arrayBuffer())
    const inked = await browser.evaluate(async (base64) => {
      const data = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
      const image = await createImageBitmap(new Blob([data], { type: 'image/png' }))
      const canvas = new OffscreenCanvas(image.width, image.height)
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(image, 0, 0)
      // Below the picture, which is meant to run off the edges.
      const { data: pixels, width } = ctx.getImageData(0, 380, image.width, image.height - 380)
      const columns = Array.from({ length: width }, (_, x) => x).filter((x) => {
        for (let i = x * 4; i < pixels.length; i += width * 4) if (pixels[i] < 200) return true
        return false
      })
      return { from: columns[0], to: columns.at(-1)! }
    }, file.toString('base64'))
    expect(inked.from).toBeGreaterThan(110)
    expect(inked.to).toBeLessThan(1090)
    // The lettering is there at all.
    expect(inked.to - inked.from).toBeGreaterThan(700)
  }
})

test('the GIF loops, moves and opens on the finished picture', async ({ page: browser }) => {
  const response = await card('/card.gif')
  const file = Buffer.from(await response.arrayBuffer())
  expect(response.headers.get('content-type')).toBe('image/gif')
  expect(file.length).toBeLessThan(1_000_000)
  expect(file.includes('NETSCAPE2.0')).toBe(true)

  // Decoded by a real browser: first and last frames match, the middle differs.
  await browser.goto('/favicon.svg')
  const frames = await browser.evaluate(async (base64) => {
    const data = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
    const decoder = new ImageDecoder({ data, type: 'image/gif' })
    await Promise.all([decoder.tracks.ready, decoder.completed])
    const count = decoder.tracks.selectedTrack!.frameCount
    const read = async (frameIndex: number) => {
      const { image } = await decoder.decode({ frameIndex })
      const canvas = new OffscreenCanvas(image.displayWidth, image.displayHeight)
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(image, 0, 0)
      return ctx.getImageData(0, 0, canvas.width, canvas.height).data.join()
    }
    const [first, middle, last] = [await read(0), await read(Math.floor(count / 3)), await read(count - 1)]
    return { count, loops: first === last, moves: first !== middle }
  }, file.toString('base64'))
  expect(frames.count).toBeGreaterThan(20)
  expect(frames).toMatchObject({ loops: true, moves: true })
})

test('the film can start before it has fully arrived, and be fetched in pieces', async () => {
  const whole = await card('/card.mp4')
  const file = Buffer.from(await whole.arrayBuffer())
  expect(whole.headers.get('content-type')).toBe('video/mp4')
  expect(file.toString('latin1', 4, 8)).toBe('ftyp')
  expect(file.indexOf('moov')).toBeLessThan(file.indexOf('mdat'))
  expect(file.length).toBeLessThan(3_000_000)

  const piece = await card('/card.mp4', { range: 'bytes=100-199' })
  expect(piece.status).toBe(206)
  expect(piece.headers.get('content-range')).toBe(`bytes 100-199/${file.length}`)
  expect(Buffer.from(await piece.arrayBuffer()).equals(file.subarray(100, 200))).toBe(true)
  const tail = await card('/card.mp4', { range: 'bytes=-10' })
  expect(Buffer.from(await tail.arrayBuffer()).equals(file.subarray(-10))).toBe(true)
  expect((await card('/card.mp4', { range: `bytes=${file.length}-` })).status).toBe(416)

  const head = await card('/card.mp4', {}, 'HEAD')
  expect(head.headers.get('content-length')).toBe(String(file.length))
  expect((await head.arrayBuffer()).byteLength).toBe(0)
})

test('the picture changes when the table does, and old addresses still lead to it', async () => {
  const slug = await createEvent('Sunday Supper')
  const before = tag((await page(`/p/${slug}`)).html, 'og:image')!
  expect(tag((await page(`/p/${slug}`)).html, 'og:image')).toBe(before)

  await addDish(slug, 'Vegetable biryani')
  const after = tag((await page(`/p/${slug}`)).html, 'og:image')!
  expect(after).not.toBe(before)

  // A second biryani looks the same, so nobody has to fetch it again.
  await addDish(slug, 'Another biryani')
  expect(tag((await page(`/p/${slug}`)).html, 'og:image')).toBe(after)

  const old = await card(before)
  expect(old.status).toBe(307)
  expect(`https://potluck.test${old.headers.get('location')}`).toBe(after)
})

test('a dead link or a silent database falls back to the Potluck card', async () => {
  const dead = await page('/p/nosuchevent1')
  expect(dead.status).toBe(200)
  expect(tag(dead.html, 'og:image')).toContain('https://potluck.test/card.png')
  expect((await card('/p/nosuchevent1/card.png')).headers.get('location')).toBe('/card.png')

  // A paused Supabase project: requests go out and nothing ever comes back.
  const slug = await createEvent('Quiet Night')
  const real = globalThis.fetch
  globalThis.fetch = (_, init) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(init.signal!.reason))
    })
  try {
    const started = Date.now()
    const { status, html } = await page(`/p/${slug}`)
    expect(Date.now() - started).toBeLessThan(4000)
    expect(status).toBe(200)
    expect(tag(html, 'og:image')).toContain('https://potluck.test/card.png')
    expect(html).toContain('<div id="root"></div>')
  } finally {
    globalThis.fetch = real
  }
})

test('names we have no letters for still make a card', async () => {
  for (const name of ['दीवाली पार्टी', '🌮🌮🌮', 'W'.repeat(80), 'a b c d e f '.repeat(5)]) {
    const slug = await createEvent(name, null)
    const { html } = await page(`/p/${slug}`)
    expect(tag(html, 'og:title')).toBe(name.trim())
    expect((await card(tag(html, 'og:image')!)).status).toBe(200)
  }
})

test('sharing a link has its picture and film made ready', async ({ page: browser }) => {
  const slug = await createEvent('Copy Me')
  await browser.goto(`/p/${slug}`)
  const still = browser.waitForRequest(`**/p/${slug}/card.png`)
  const film = browser.waitForRequest(`**/p/${slug}/card.mp4`)
  await browser.getByRole('button', { name: 'Share' }).click()
  await still
  // Asked about, not downloaded: guests share links too, on mobile data.
  expect((await film).method()).toBe('HEAD')
})

test('chat apps are sent to the preview page and people are not', async () => {
  interface Condition {
    key: string
    value?: string
  }
  interface Rewrite {
    source: string
    destination: string
    has?: Condition[]
    missing?: Condition[]
  }
  const { rewrites } = JSON.parse(readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')) as {
    rewrites: Rewrite[]
  }
  /** Vercel's rule: first match wins, and a value has to match in full. */
  const destination = (headers: Record<string, string>) =>
    rewrites
      .filter((rule) => rule.source === '/(.*)')
      .find(
        ({ has = [], missing = [] }) =>
          has.every(({ key, value }) => new RegExp(`^${value}$`).test(headers[key] ?? '')) &&
          missing.every(({ key }) => !(key in headers)),
      )?.destination

  // Apps that load the link in a web view look like a browser but for the name.
  for (const agent of [
    MESSAGES,
    SLACK,
    'WhatsApp/2.23.20.0',
    'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)',
    'TelegramBot (like TwitterBot)',
    'Twitterbot/1.0',
    'LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)',
    'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
    'Mozilla/5.0 (Windows NT 6.1; WOW64) SkypeUriPreview Preview/0.5',
  ]) {
    expect(destination({ 'user-agent': agent, 'sec-fetch-dest': 'document' }), agent).toBe('/api/page')
  }
  // An app nobody has heard of gives itself away by not being a browser.
  expect(destination({ 'user-agent': 'SomeNewChat/1.0' })).toBe('/api/page')

  for (const agent of [
    'Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.1 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 400.0.0.0',
  ]) {
    expect(destination({ 'user-agent': agent, 'sec-fetch-dest': 'document' }), agent).toBe('/app.html')
  }
})
