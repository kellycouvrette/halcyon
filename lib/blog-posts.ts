import 'server-only'
import { blogPosts as legacyBlogPosts, type BlogPost } from '@/lib/site-data'
import { propertyRequest, publicPropertyRequest } from '@/lib/dashboard-properties'

export type BlogSection = { heading?: string; body?: string[]; links?: { name: string; url: string }[] }
export type BlogRecord = BlogPost & { id: string | null; status: 'draft' | 'published' | 'archived'; publishedOn: string | null; seoTitle: string | null; seoDescription: string | null }
type DatabaseBlogPost = { id: string; slug: string; title: string; excerpt: string; content: BlogSection[]; image: string | null; seo_title: string | null; seo_description: string | null; status: 'draft' | 'published' | 'archived'; published_on: string | null }

function formatDate(value: string | null, fallback: string) {
  if (!value) return fallback
  return new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`))
}

function mergePost(row: DatabaseBlogPost, legacy?: BlogPost): BlogRecord {
  const content = Array.isArray(row.content) && row.content.length ? row.content : legacy?.content ?? []
  return { id: row.id, slug: row.slug, title: row.title || legacy?.title || '', date: formatDate(row.published_on, legacy?.date || ''), excerpt: row.excerpt || legacy?.excerpt || '', content, image: row.image || legacy?.image, status: row.status, publishedOn: row.published_on, seoTitle: row.seo_title, seoDescription: row.seo_description }
}

export async function getBlogPosts(): Promise<BlogRecord[]> {
  let rows: DatabaseBlogPost[] = []
  try { rows = await publicPropertyRequest<DatabaseBlogPost[]>('blog_posts?select=id,slug,title,excerpt,content,image,seo_title,seo_description,status,published_on,updated_at&status=eq.published&order=published_on.desc,updated_at.desc') } catch { return legacyBlogPosts.map(post => ({ ...post, id: null, status: 'published' as const, publishedOn: null, seoTitle: null, seoDescription: null })) }
  const legacyBySlug = new Map(legacyBlogPosts.map(post => [post.slug, post]))
  const merged = rows.map(row => mergePost(row, legacyBySlug.get(row.slug)))
  const existing = new Set(rows.map(row => row.slug))
  return [...merged, ...legacyBlogPosts.filter(post => !existing.has(post.slug)).map(post => ({ ...post, id: null, status: 'published' as const, publishedOn: null, seoTitle: null, seoDescription: null }))]
}

export async function getDashboardBlogPosts(): Promise<BlogRecord[]> {
  let rows: DatabaseBlogPost[] = []
  try { rows = await propertyRequest<DatabaseBlogPost[]>('blog_posts?order=status.asc,published_on.desc,updated_at.desc') } catch { return legacyBlogPosts.map(post => ({ ...post, id: null, status: 'published' as const, publishedOn: null, seoTitle: null, seoDescription: null })) }
  const legacyBySlug = new Map(legacyBlogPosts.map(post => [post.slug, post]))
  return rows.map(row => mergePost(row, legacyBySlug.get(row.slug)))
}
