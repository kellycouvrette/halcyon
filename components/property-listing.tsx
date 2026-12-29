import { PageHero } from '@/components/page-hero'
import { SubNav } from '@/components/section'
import { PropertyCard } from '@/components/property-card'
import { Reveal } from '@/components/reveal'
import { properties } from '@/lib/site-data'
import { getPublicProperties } from '@/lib/public-properties'

const propertyNav = [
  { label: 'All Properties', href: '/halcyon-properties' },
  { label: 'For Sale', href: '/halcyon-properties/for-sale' },
  { label: 'For Rent', href: '/halcyon-properties/for-rent' },
]

type Props = {
  title: string
  subtitle: string
  filter?: 'for-sale' | 'for-rent'
  active: string
}

function addressKey(property: (typeof properties)[number]) {
  return (property.dedupeAddress || property.address)
    .toLowerCase()
    .replace(/\b(unit|apt|apartment|suite|ste)\b/g, '')
    .replace(/[^a-z0-9]/g, '')
}

export async function PropertyListing({ title, subtitle, filter, active }: Props) {
  const legacyProperties = filter ? properties.filter((property) => property.status === filter) : properties
  let dashboardProperties: typeof properties = []
  try {
    dashboardProperties = await getPublicProperties(filter)
  } catch (error) {
    console.error('Could not load approved dashboard listings for the public website:', error)
  }

  const listingsByAddress = new Map(legacyProperties.map((property) => [addressKey(property), property]))
  for (const property of dashboardProperties) {
    const key = addressKey(property)
    const legacy = listingsByAddress.get(key)
    // Keep a legacy Zillow URL as a safe fallback while older rows are being
    // populated with their database external listing link.
    listingsByAddress.set(key, { ...legacy, ...property, zillowUrl: property.zillowUrl || legacy?.zillowUrl })
  }
  const list = [...listingsByAddress.values()]

  return (
    <>
      <PageHero eyebrow="Halcyon Properties" title={title} subtitle={subtitle} image="/images/hero-exterior.png" />
      <SubNav links={propertyNav} active={active} />

      <section className="bg-background">
        <div className="container-page py-16 sm:py-20">
          {list.length > 0 ? (
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((property, i) => (
                <Reveal key={property.slug} delay={(i % 3) * 100}>
                  <PropertyCard property={property} />
                </Reveal>
              ))}
            </div>
          ) : (
            <p className="py-12 text-center text-muted-foreground">
              No properties are currently listed in this category. Please check back soon.
            </p>
          )}
        </div>
      </section>
    </>
  )
}
