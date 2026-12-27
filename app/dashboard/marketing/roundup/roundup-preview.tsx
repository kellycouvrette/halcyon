'use client'
import { useState } from 'react'
type Rendered = { previews: string[]; previewMime: string; extension: string; width: number; height: number; pages: number }

export function RoundupPreview({ rentalCount }: { rentalCount: number }) {
  const [rendered, setRendered] = useState<Rendered | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function preview() {
    setBusy(true); setError(''); setRendered(null)
    try {
      const response = await fetch('/dashboard/marketing/roundup/render', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      const result = await response.json()
      if (!response.ok) throw Error(result.error || 'Unable to render the roundup.')
      setRendered(result)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to render the roundup.') } finally { setBusy(false) }
  }
  async function download() {
    try {
      const response = await fetch('/dashboard/marketing/roundup/render', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ output: 'download' }) })
      if (!response.ok) throw Error((await response.json()).error || 'Download failed.')
      const url = URL.createObjectURL(await response.blob()); const link = document.createElement('a'); link.href = url; link.download = 'halcyon-weekly-rental-roundup.pdf'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Download failed.') }
  }
  return <section className="studio-editor roundup-editor">
    <div className="studio-fields"><h2>Rental roundup output</h2><p>Current active rentals: {rentalCount}. The preview and PDF use the same server-rendered HTML and CSS.</p><button className="property-button" type="button" onClick={preview} disabled={busy}>{busy ? 'Rendering…' : 'Generate weekly roundup'}</button></div>
    <section className="studio-result" aria-label="Weekly rental roundup preview" aria-busy={busy}>
      {error && <p className="property-message property-error" role="alert">{error}</p>}
      {rendered ? <><div className="studio-result-toolbar"><span>{rendered.width} × {rendered.height} · {rendered.pages} page{rendered.pages === 1 ? '' : 's'}</span><button className="property-button" type="button" onClick={download}>Download PDF</button></div>{rendered.previews.map((preview, index) => <figure key={index}><img src={`data:${rendered.previewMime};base64,${preview}`} alt={`Weekly rental roundup page ${index + 1}`} /><figcaption>Page {index + 1}</figcaption></figure>)}</> : <div className="studio-preview-empty"><h2>Available rentals</h2><p>Generate a preview to see all active rentals, four per page.</p></div>}
    </section>
  </section>
}
