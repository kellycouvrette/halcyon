import { NextResponse } from 'next/server'
import { publicPropertyRequest } from '@/lib/dashboard-properties'

export const runtime = 'nodejs'

type PublicPhoto = { storage_path: string }
const mimeByExtension: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }

function mimeTypeForPath(storagePath: string) {
  const extension = storagePath.split('.').pop()?.toLowerCase() || ''
  return mimeByExtension[extension] || null
}

export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params
  if (path.length !== 2 || !/^[0-9a-f-]{36}$/i.test(path[0]) || !/^[0-9a-f-]{36}-[a-zA-Z0-9._-]{1,180}$/.test(path[1])) {
    return new NextResponse(null, { status: 404 })
  }
  const storagePath = path.join('/')
  try {
    const photos = await publicPropertyRequest<PublicPhoto[]>(
      `property_photos?select=storage_path&storage_path=eq.${encodeURIComponent(storagePath)}&is_cover=eq.true&limit=1`,
    )
    const photo = photos[0]
    const mimeType = mimeTypeForPath(storagePath)
    if (!photo || photo.storage_path !== storagePath || !mimeType) {
      return new NextResponse(null, { status: 404 })
    }

    const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const apiKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    if (!baseUrl || !apiKey) return new NextResponse(null, { status: 503 })
    const encodedPath = storagePath.split('/').map(encodeURIComponent).join('/')
    const result = await fetch(`${baseUrl.replace(/\/$/, '')}/storage/v1/object/authenticated/property-photos/${encodedPath}`, {
      headers: { apikey: apiKey, Authorization: `Bearer ${apiKey}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    })
    if (!result.ok) return new NextResponse(null, { status: result.status === 404 ? 404 : 502 })
    return new Response(result.body, {
      headers: {
        'Content-Type': mimeType,
        'Cache-Control': 'public, max-age=300, s-maxage=300',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    return NextResponse.json({ error: 'Listing photo unavailable.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
