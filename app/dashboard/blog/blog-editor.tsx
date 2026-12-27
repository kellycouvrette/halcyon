'use client'
import { useMemo, useState } from 'react'

type Section = { heading: string; body: string; links: string }
type Post = { id: string | null; slug: string; title: string; excerpt: string; image?: string; seoTitle?: string | null; seoDescription?: string | null; publishedOn?: string | null; status: string; content: { heading?: string; body?: string[]; links?: { name: string; url: string }[] }[] }

export function BlogEditor({ post, action, submitLabel }: { post?: Post; action: (form: FormData) => void; submitLabel: string }) {
  const initial = post?.content?.length ? post.content.map(section => ({ heading: section.heading || '', body: (section.body || []).join('\n'), links: (section.links || []).map(link => `${link.name} | ${link.url}`).join('\n') })) : [{ heading: '', body: '', links: '' }]
  const [sections, setSections] = useState<Section[]>(initial)
  const content = useMemo(() => JSON.stringify(sections.map(section => {
    const links = section.links.split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line => { const separator = line.indexOf('|'); return separator > 0 ? { name: line.slice(0, separator).trim(), url: line.slice(separator + 1).trim() } : null }).filter((link): link is { name: string; url: string } => Boolean(link?.name && /^https?:\/\//i.test(link.url)))
    return { ...(section.heading.trim() ? { heading: section.heading.trim() } : {}), ...(section.body.trim() ? { body: section.body.split(/\r?\n/).map(line => line.trim()).filter(Boolean) } : {}), ...(links.length ? { links } : {}) }
  }).filter(section => Object.keys(section).length)), [sections])
  const update = (index: number, patch: Partial<Section>) => setSections(current => current.map((section, sectionIndex) => sectionIndex === index ? { ...section, ...patch } : section))
  return <form action={action} className="property-form blog-editor">
    {post?.id && <input type="hidden" name="id" value={post.id} />}
    <div className="blog-editor-grid"><label><span>Title</span><input name="title" required maxLength={300} defaultValue={post?.title} /></label><label><span>URL slug</span><input name="slug" required maxLength={160} pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={post?.slug} /></label></div>
    <label><span>Excerpt</span><textarea name="excerpt" rows={3} maxLength={1000} defaultValue={post?.excerpt} /></label>
    <label><span>Hero image upload</span>{post?.image && <input type="hidden" name="image" value={post.image} />}<input name="hero_image" type="file" accept="image/jpeg,image/png,image/webp" /><small>Choose a JPG, PNG, or WebP file up to 10 MB. Leave this blank to keep the current hero image.</small></label>
    <div className="blog-sections"><div className="property-record-heading"><h3>Article sections</h3><p>Add an optional section heading and paragraphs separated by line breaks.</p></div>{sections.map((section, index) => <fieldset className="blog-section-editor" key={index}><legend>Section {index + 1}</legend><label><span>Section heading</span><input value={section.heading} maxLength={200} onChange={event => update(index, { heading: event.target.value })} /></label><label><span>Paragraphs</span><textarea rows={5} value={section.body} onChange={event => update(index, { body: event.target.value })} /></label>{sections.length > 1 && <button className="property-secondary-link" type="button" onClick={() => setSections(current => current.filter((_, itemIndex) => itemIndex !== index))}>Remove section</button>}</fieldset>)}<button className="property-secondary-link" type="button" onClick={() => setSections(current => [...current, { heading: '', body: '', links: '' }])}>Add section</button></div>
    <input type="hidden" name="content_json" value={content} />
    <div className="blog-editor-grid"><label><span>Status</span><select name="status" defaultValue={post?.status || 'draft'}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label><label><span>Published date</span><input type="date" name="published_on" defaultValue={post?.publishedOn || ''} /></label></div>
    <label><span>SEO title</span><input name="seo_title" maxLength={300} defaultValue={post?.seoTitle || ''} /></label><label><span>SEO description</span><textarea name="seo_description" rows={2} maxLength={1000} defaultValue={post?.seoDescription || ''} /></label><button className="property-button" type="submit">{submitLabel}</button>
  </form>
}
