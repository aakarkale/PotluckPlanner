// Which link a request is about. Vercel may hand a function either the address
// that was asked for or the one it was rewritten to, so both are understood.

const SLUG = /^[A-Za-z0-9_-]{1,64}$/

export interface Address {
  /** Where this site lives, e.g. https://example.com. */
  origin: string
  /** The event being shared, or null for Potluck itself. */
  slug: string | null
  path: string
  query: URLSearchParams
}

export function address(request: Request): Address {
  const url = new URL(request.url)
  const host = request.headers.get('x-forwarded-host') ?? url.host
  const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(host)
  const slug = url.pathname.match(/^\/p\/([^/]+)/)?.[1] ?? url.searchParams.get('slug')
  return {
    origin: `${local ? 'http' : 'https'}://${host}`,
    slug: slug && SLUG.test(slug) ? slug : null,
    path: url.pathname,
    query: url.searchParams,
  }
}
