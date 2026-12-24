// The page a chat app reads when someone pastes a link. It is the ordinary app
// shell with the right title and picture filled in, because these apps read the
// HTML but never run it. People's browsers do not come through here: vercel.json
// sends them the static page, so nothing below can slow a guest down.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { address } from './address'
import { EDITION, formatLongDate, isPast, sharedEvent, version } from './event'
import { FORMATS, type Format } from './formats'

/** Apps given the animated picture. Everyone else gets a still, plus a film
 *  for those that play one (Messages does, on its own). */
const PLAYS_GIFS = /Slackbot|Slack-ImgProxy|Discordbot/i

interface Preview {
  title: string
  description: string
  /** Where the card lives, without its file ending. */
  card: string
  version: string
  alt: string
  /** Event links are for the people they are sent to, not for search engines. */
  unlisted: boolean
}

const HOUSE: Preview = {
  title: 'Who’s bringing the potato salad?',
  description:
    'Put the whole potluck menu on one link. Guests claim a dish without signing up, and you see what’s still missing.',
  card: '/card',
  version: EDITION,
  alt: 'Plates of biryani, pie, samosas, salad and jalebi, printed in blue and tomato ink.',
  unlisted: false,
}

async function previewFor(slug: string | null): Promise<Preview> {
  const event = slug ? await sharedEvent(slug) : null
  if (!event) return { ...HOUSE, unlisted: slug !== null }

  const when = event.date ? `${formatLongDate(event.date)}. ` : ''
  const over = event.date !== null && isPast(event.date)
  return {
    title: event.name,
    description: over
      ? `${when}See what everyone brought.`
      : `${when}Pick a dish to bring. No sign-up, just your name.`,
    card: `/p/${slug}/card`,
    version: version(event),
    alt: `An invitation to ${event.name}, printed in blue and tomato ink.`,
    unlisted: true,
  }
}

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`)

function tags(preview: Preview, origin: string, path: string, gifs: boolean): string {
  const file = (format: Format) => `${origin}${preview.card}.${format}?v=${preview.version}`
  const picture: Format = gifs ? 'gif' : 'png'
  const properties: [string, string | number][] = [
    ['og:site_name', 'Potluck'],
    ['og:type', 'website'],
    ['og:url', origin + path],
    ['og:title', preview.title],
    ['og:description', preview.description],
    ['og:image', file(picture)],
    ['og:image:type', FORMATS[picture].type],
    ['og:image:width', FORMATS[picture].width],
    ['og:image:height', FORMATS[picture].height],
    ['og:image:alt', preview.alt],
  ]
  if (!gifs) {
    properties.push(
      ['og:video', file('mp4')],
      ['og:video:secure_url', file('mp4')],
      ['og:video:type', FORMATS.mp4.type],
      ['og:video:width', FORMATS.mp4.width],
      ['og:video:height', FORMATS.mp4.height],
    )
  }
  const names: [string, string][] = [
    ['description', preview.description],
    ['twitter:card', 'summary_large_image'],
    ['twitter:title', preview.title],
    ['twitter:description', preview.description],
    ['twitter:image', file(picture)],
    ['twitter:image:alt', preview.alt],
  ]
  if (preview.unlisted) names.push(['robots', 'noindex'])
  return [
    ...properties.map(([key, value]) => `<meta property="${key}" content="${escape(String(value))}" />`),
    ...names.map(([key, value]) => `<meta name="${key}" content="${escape(value)}" />`),
  ].join('\n    ')
}

/** The built page. On Vercel it is stored as app.html, so that the front page
 *  can come through the rewrites like every other address. */
let shell: Promise<string> | undefined
function readShell(): Promise<string> {
  const built = (file: string) => readFile(path.join(process.cwd(), 'dist', file), 'utf8')
  return built('app.html').catch(() => built('index.html'))
}

export async function GET(request: Request): Promise<Response> {
  const { origin, slug, path: asked } = address(request)
  shell ??= readShell()
  const [html, preview] = await Promise.all([shell, previewFor(slug)])
  const gifs = PLAYS_GIFS.test(request.headers.get('user-agent') ?? '')
  const shared = slug ? `/p/${slug}` : asked.startsWith('/api/') ? '/' : asked

  // Replacement functions, because a "$&" in someone's event name is just text.
  let page = html.replace(
    /<!-- link-preview -->[\s\S]*?<!-- \/link-preview -->/,
    () => tags(preview, origin, shared, gifs),
  )
  if (preview.title !== HOUSE.title) {
    page = page.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escape(preview.title)} — Potluck</title>`)
  }
  return new Response(request.method === 'HEAD' ? null : page, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      // Rare, cheap and different per app, so it is worked out every time.
      'cache-control': 'no-store',
    },
  })
}

export const HEAD = GET
