'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { hasDashboardSession } from '@/lib/dashboard-auth'
import { propertyRequest } from '@/lib/dashboard-properties'
import { supabaseStorageRequest } from '@/lib/supabase-server'

async function guard() { if (!await hasDashboardSession()) redirect('/dashboard') }
function text(form: FormData, name: string, max: number, required = false) {
  const value = String(form.get(name) || '').trim()
  if (required && !value || value.length > max) throw Error(`Check ${name}.`)
  return value || null
}
function sections(form: FormData) {
  const raw = String(form.get('content_json') || '[]')
  let parsed: unknown
  try { parsed = JSON.parse(raw) } catch { throw Error('Use valid blog sections.') }
  if (!Array.isArray(parsed) || parsed.length > 40) throw Error('Add no more than 40 sections.')
  return parsed.map(section => {
    if (!section || typeof section !== 'object') throw Error('Use valid blog sections.')
    const value = section as { heading?: unknown; body?: unknown; links?: unknown }
    const heading = typeof value.heading === 'string' ? value.heading.trim() : ''
    const body = Array.isArray(value.body)
      ? value.body.filter((paragraph): paragraph is string => typeof paragraph === 'string').map(paragraph => paragraph.trim()).filter(Boolean)
      : typeof value.body === 'string'
        ? value.body.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
        : []
    if (heading.length > 200 || body.some(paragraph => paragraph.length > 5000)) throw Error('A blog section is too long.')
    const links = Array.isArray(value.links) ? value.links.map(link => {
      if (!link || typeof link !== 'object') return null
      const item = link as { name?: unknown; url?: unknown }
      const name = typeof item.name === 'string' ? item.name.trim() : ''
      const url = typeof item.url === 'string' ? item.url.trim() : ''
      if (!name && !url) return null
      if (name.length > 200 || !/^https?:\/\//i.test(url) || url.length > 2000) throw Error('Use valid section links.')
      return { name, url }
    }).filter((link): link is { name: string; url: string } => Boolean(link)) : []
    if (!heading && body.length === 0 && links.length === 0) return null
    return { ...(heading ? { heading } : {}), ...(body.length ? { body } : {}), ...(links.length ? { links } : {}) }
  }).filter(Boolean)
}
async function uploadHeroImage(file: File, slug: string) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size <= 0 || file.size > 10485760) throw Error('Choose a JPG, PNG, or WebP image up to 10 MB.')
  const extension = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
  const storagePath = `${slug}/${crypto.randomUUID()}.${extension}`
  await supabaseStorageRequest(`object/blog-images/${storagePath}`, { method: 'POST', headers: { 'Content-Type': file.type, 'x-upsert': 'false' }, body: await file.arrayBuffer() })
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) throw Error('Supabase storage is not configured.')
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/public/blog-images/${storagePath}`
}
async function save(form: FormData, id: string | null) {
  await guard()
  try {
    const slugValue = text(form, 'slug', 160, true)
    if (!slugValue) throw Error('Enter a slug.')
    const slug = slugValue
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw Error('Use a lowercase hyphenated slug.')
    const title = text(form, 'title', 300, true)
    const excerpt = text(form, 'excerpt', 1000) || ''
    const status = String(form.get('status') || 'draft')
    if (!['draft', 'published', 'archived'].includes(status)) throw Error('Choose a valid post status.')
    const selectedFile = form.get('hero_image')
    const image = selectedFile instanceof File && selectedFile.size > 0 ? await uploadHeroImage(selectedFile, slug) : text(form, 'image', 500)
    const payload = { slug, title, excerpt, content: sections(form), image, seo_title: text(form, 'seo_title', 300), seo_description: text(form, 'seo_description', 1000), status, published_on: status === 'published' ? (text(form, 'published_on', 10) || new Date().toISOString().slice(0, 10)) : text(form, 'published_on', 10) }
    await propertyRequest(id ? `blog_posts?id=eq.${id}` : 'blog_posts', { method: id ? 'PATCH' : 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(payload) })
    revalidatePath('/dashboard/blog'); revalidatePath('/living-halcyon'); revalidatePath(`/living-halcyon/${slug}`); revalidatePath('/')
  } catch (error) { redirect(`/dashboard/blog?error=${encodeURIComponent(error instanceof Error ? error.message : 'Could not save the blog post.')}`) }
  redirect('/dashboard/blog?saved=1')
}
export async function createBlogPost(form: FormData) { return save(form, null) }
export async function updateBlogPost(form: FormData) { return save(form, String(form.get('id') || '') || null) }
export async function archiveBlogPost(form: FormData) {
  await guard(); const id = String(form.get('id') || ''); if (!/^[a-f\d-]{36}$/i.test(id)) redirect('/dashboard/blog')
  await propertyRequest(`blog_posts?id=eq.${id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'archived' }) })
  revalidatePath('/dashboard/blog'); revalidatePath('/living-halcyon'); redirect('/dashboard/blog?archived=1')
}
