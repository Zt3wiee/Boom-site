import { NextResponse, type NextRequest } from 'next/server'

/** Tells the website's outer frame (header, footer) which address was asked for, so a signed-in editor can preview
    drafts there too. It grants nothing by itself: src/tw/preview.ts checks who is signed in. */
export function proxy(req: NextRequest) {
  const headers = new Headers(req.headers)
  headers.set('x-boom-query', req.nextUrl.search)
  return NextResponse.next({ request: { headers } })
}
export const config = { matcher: ['/en', '/zh', '/en/:path*', '/zh/:path*'] }
