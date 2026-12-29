'use client'

import { useState } from 'react'
import { SiteImage } from '@/components/site-image'
import type { Property } from '@/lib/site-data'

export function PropertyCard({ property }: { property: Property }) {
  const [confirming, setConfirming] = useState(false)
  const className = "group flex flex-col overflow-hidden border border-border bg-card transition-shadow hover:shadow-lg"
  const content = (
    <>
      <div className="relative aspect-[4/3] overflow-hidden">
        <SiteImage
          src={property.image}
          alt={property.title}
          label="Property Photo"
          imgClassName="transition-transform duration-500 group-hover:scale-105"
        />
        <span className="absolute left-4 top-4 bg-background px-3 py-1 text-xs font-semibold uppercase tracking-wider text-foreground">
          {property.status === 'for-sale' ? 'For Sale' : 'For Rent'}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-6">
        {property.price && <p className="font-serif text-2xl text-foreground">{property.price}</p>}
        <h3 className="mt-2 text-lg leading-snug text-foreground text-balance group-hover:text-silver">
          {property.title}
        </h3>
        <p className="mt-2 text-sm text-muted-foreground">{property.address}</p>
        {(property.beds !== null || property.baths !== null || property.sqft !== null) && (
          <div className="mt-auto flex gap-5 border-t border-border pt-4 text-sm text-muted-foreground">
            {property.beds !== null && <span><strong className="text-foreground">{property.beds}</strong> Beds</span>}
            {property.baths !== null && <span><strong className="text-foreground">{property.baths}</strong> Baths</span>}
            {property.sqft !== null && <span><strong className="text-foreground">{property.sqft.toLocaleString()}</strong> Sq Ft</span>}
          </div>
        )}
      </div>
    </>
  )

  if (!property.zillowUrl) return <article className={className}>{content}</article>

  return <>
    <button type="button" className={`${className} w-full text-left`} onClick={() => setConfirming(true)}>
      {content}
    </button>
    {confirming && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="presentation" onClick={() => setConfirming(false)}>
      <div className="w-full max-w-md border border-border bg-card p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby={`listing-link-${property.slug}`} onClick={event => event.stopPropagation()}>
        <h2 id={`listing-link-${property.slug}`} className="font-serif text-2xl text-foreground">Open Zillow listing?</h2>
        <p className="mt-3 break-all text-sm text-muted-foreground">Would you like to be redirected to {property.zillowUrl}?</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a href={property.zillowUrl} target="_blank" rel="noopener noreferrer" className="bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground" onClick={() => setConfirming(false)}>Continue to Zillow</a>
          <button type="button" className="border border-border px-4 py-2 text-sm text-foreground" onClick={() => setConfirming(false)}>Cancel</button>
        </div>
      </div>
    </div>}
  </>
}
