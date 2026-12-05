import { BUSINESS, SITE_URL, CURRENCY, OPEN_WEEKDAYS, SLOT_TIMES, SLOT_DURATION_MINUTES } from '@/lib/config'

/**
 * Shared structured data (schema.org JSON-LD).
 *
 * Every page refers to the same business entity by `@id`, so search engines merge the
 * Organization, the local business, the website and each product/service into one knowledge
 * graph node instead of seeing several unrelated "Pholar Natural"s.
 */

export const ORG_ID = `${SITE_URL}/#organization`
export const WEBSITE_ID = `${SITE_URL}/#website`

export const DEFAULT_OG_IMAGE = '/images/og-default.jpg'

/** Absolute URL for a path or an already-absolute (e.g. Cloudinary) URL. */
export function absoluteUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl
  return `${SITE_URL}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

function closingTime(): string {
  const last = SLOT_TIMES[SLOT_TIMES.length - 1]
  const [h, m] = last.split(':').map(Number)
  const end = h * 60 + m + SLOT_DURATION_MINUTES
  return `${String(Math.floor(end / 60)).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}`
}

/** Social profile URLs saved in the admin settings (Instagram, Facebook, TikTok). */
export function socialProfiles(settings: Record<string, string | undefined>): string[] {
  return ['instagram_url', 'facebook_url', 'tiktok_url']
    .map((k) => settings[k]?.trim())
    .filter((u): u is string => Boolean(u && /^https?:\/\//i.test(u)))
}

/** The salon + shop as a local business — the entity Google Business Profile maps onto. */
export function businessJsonLd(sameAs: string[] = []) {
  const { address } = BUSINESS
  return {
    '@context': 'https://schema.org',
    '@type': ['HairSalon', 'Store'],
    '@id': ORG_ID,
    name: BUSINESS.name,
    slogan: BUSINESS.tagline,
    description:
      'Natural hair care brand and hair salon in Toronto, Canada: botanical hair oil and shampoo shipped across Canada, plus braids, cornrows, twists, treatments and waxing by appointment.',
    url: SITE_URL,
    logo: absoluteUrl('/logo.svg'),
    image: absoluteUrl(DEFAULT_OG_IMAGE),
    email: BUSINESS.email,
    ...(BUSINESS.phone && { telephone: BUSINESS.phone }),
    address: {
      '@type': 'PostalAddress',
      ...(address.street && { streetAddress: address.street }),
      addressLocality: address.locality,
      addressRegion: address.region,
      ...(address.postalCode && { postalCode: address.postalCode }),
      addressCountry: address.country,
    },
    areaServed: BUSINESS.areaServed.map((name) => ({ '@type': 'Place', name })),
    priceRange: '$$',
    currenciesAccepted: CURRENCY,
    paymentAccepted: 'Credit Card, Debit Card',
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: OPEN_WEEKDAYS.map((d) => DAY_NAMES[d]),
        opens: SLOT_TIMES[0],
        closes: closingTime(),
      },
    ],
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer service',
      email: BUSINESS.email,
      ...(BUSINESS.phone && { telephone: BUSINESS.phone }),
      areaServed: 'CA',
      availableLanguage: ['English'],
      url: `${SITE_URL}/contact`,
    },
    potentialAction: {
      '@type': 'ReserveAction',
      target: `${SITE_URL}/book`,
      name: 'Book an appointment',
    },
    ...(sameAs.length > 0 && { sameAs }),
  }
}

/** Sitewide WebSite node (site name in search results). */
export function websiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    name: BUSINESS.name,
    url: SITE_URL,
    inLanguage: 'en-CA',
    publisher: { '@id': ORG_ID },
  }
}

/** BreadcrumbList for a trail of `[label, path]` pairs, starting after Home. */
export function breadcrumbJsonLd(trail: [label: string, path: string][]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [['Home', '/'] as [string, string], ...trail].map(([name, path], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: absoluteUrl(path),
    })),
  }
}

/**
 * Canadian shipping and return terms for product offers — required for Google's free
 * merchant listings. Rates come from the admin settings so they never drift from checkout;
 * timings and the return window mirror the shipping and refund policy pages.
 */
export function offerPolicies(settings: Record<string, string | undefined>) {
  const rateCents = Number(settings.shipping_rate_domestic_cents ?? NaN)
  const freeOverCents = Number(settings.free_shipping_threshold_cents ?? NaN)
  const businessDays = (min: number, max: number) => ({
    '@type': 'QuantitativeValue',
    minValue: min,
    maxValue: max,
    unitCode: 'DAY',
  })

  const deliveryTime = {
    '@type': 'ShippingDeliveryTime',
    handlingTime: businessDays(1, 2),
    transitTime: businessDays(3, 7),
  }
  const destination = { '@type': 'DefinedRegion', addressCountry: 'CA' }

  const shippingDetails = Number.isFinite(rateCents)
    ? [
        {
          '@type': 'OfferShippingDetails',
          shippingRate: { '@type': 'MonetaryAmount', value: (rateCents / 100).toFixed(2), currency: CURRENCY },
          shippingDestination: destination,
          deliveryTime,
        },
        ...(Number.isFinite(freeOverCents)
          ? [
              {
                '@type': 'OfferShippingDetails',
                shippingRate: { '@type': 'MonetaryAmount', value: '0.00', currency: CURRENCY },
                shippingDestination: destination,
                deliveryTime,
                eligibleTransactionVolume: {
                  '@type': 'PriceSpecification',
                  minPrice: (freeOverCents / 100).toFixed(2),
                  priceCurrency: CURRENCY,
                },
              },
            ]
          : []),
      ]
    : undefined

  return {
    seller: { '@id': ORG_ID },
    ...(shippingDetails && { shippingDetails }),
    hasMerchantReturnPolicy: {
      '@type': 'MerchantReturnPolicy',
      applicableCountry: 'CA',
      returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
      merchantReturnDays: 30,
      returnMethod: 'https://schema.org/ReturnByMail',
      returnFees: 'https://schema.org/ReturnFeesCustomerResponsibility',
      merchantReturnLink: `${SITE_URL}/refund-policy`,
    },
  }
}
