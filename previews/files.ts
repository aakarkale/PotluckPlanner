// Serves a card's files: /card.png for Potluck, /p/<slug>/card.png for an event,
// and the same as .gif and .mp4.
import { address } from './address'
import { eventCard, houseCard } from './card'
import { encode } from './encode'
import { sharedEvent, version } from './event'
import { FORMATS, type Format } from './formats'

/** Finished files, so that a player asking for one in pieces does not have it
 *  printed again for every piece. Oldest out first. */
const printed = new Map<string, Promise<Uint8Array>>()
const SHELF = 12

function onShelf(key: string, print: () => Promise<Uint8Array>): Promise<Uint8Array> {
  const existing = printed.get(key)
  if (existing) return existing
  const file = print()
  printed.set(key, file)
  // A failure is not worth remembering.
  file.catch(() => printed.delete(key))
  const [oldest] = printed.keys()
  if (printed.size > SHELF) printed.delete(oldest)
  return file
}

const redirect = (location: string) =>
  new Response(null, { status: 307, headers: { location, 'cache-control': 'no-store' } })

/** Players fetch films in pieces; some will not play a server that refuses. */
function pieceOf(file: Uint8Array, range: string | null): { start: number; end: number } | null {
  const match = range?.match(/^bytes=(\d*)-(\d*)$/)
  if (!match || (!match[1] && !match[2])) return null
  const last = file.length - 1
  const start = match[1] ? Number(match[1]) : Math.max(0, file.length - Number(match[2]))
  const end = match[1] && match[2] ? Math.min(last, Number(match[2])) : last
  return { start, end }
}

export async function GET(request: Request): Promise<Response> {
  const { slug, path, query } = address(request)
  const format = (path.match(/\/card\.(\w+)$/)?.[1] ?? query.get('format') ?? '') as Format
  if (!Object.hasOwn(FORMATS, format)) return new Response('Not found', { status: 404 })

  let key = `house.${format}`
  let print = async () => encode(await houseCard(), format)
  if (slug) {
    const event = await sharedEvent(slug)
    if (!event) return redirect(`/card.${format}`)
    // One address per version of a card. Anything else is sent to the right one,
    // which also stops made-up versions from being printed on request.
    const current = version(event)
    if (query.get('v') !== current) return redirect(`/p/${slug}/card.${format}?v=${current}`)
    key = `${slug}.${current}.${format}`
    print = async () => encode(await eventCard(event), format)
  }

  const file = await onShelf(key, print)
  const headers: Record<string, string> = {
    'content-type': FORMATS[format].type,
    'accept-ranges': 'bytes',
    'cache-control': 'public, max-age=3600, s-maxage=86400',
  }
  const piece = pieceOf(file, request.headers.get('range'))
  if (piece && (piece.start > piece.end || piece.start >= file.length)) {
    return new Response(null, { status: 416, headers: { 'content-range': `bytes */${file.length}` } })
  }
  const body = piece ? file.subarray(piece.start, piece.end + 1) : file
  headers['content-length'] = String(body.length)
  if (piece) headers['content-range'] = `bytes ${piece.start}-${piece.end}/${file.length}`
  return new Response(request.method === 'HEAD' ? null : new Uint8Array(body), {
    status: piece ? 206 : 200,
    headers,
  })
}

export const HEAD = GET
