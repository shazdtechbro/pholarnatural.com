import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/config'
import { getProducts } from '@/lib/api/products'

/**
 * Sitemap (doc §1.1.2).
 *
 * Only public, indexable pages appear. The admin area, the cart, checkout and the two
 * confirmation screens are deliberately excluded — they are either private or transactional and
 * are already marked `noindex`. Listing them here would contradict that.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: {
    path: string
    priority: number
    changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency']
  }[] = [
    { path: '', priority: 1, changeFrequency: 'weekly' },
    { path: '/shop', priority: 0.9, changeFrequency: 'weekly' },
    { path: '/services', priority: 0.9, changeFrequency: 'monthly' },
    { path: '/book', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/about', priority: 0.6, changeFrequency: 'monthly' },
    { path: '/faq', priority: 0.6, changeFrequency: 'monthly' },
    { path: '/contact', priority: 0.6, changeFrequency: 'monthly' },
    { path: '/shipping-policy', priority: 0.3, changeFrequency: 'yearly' },
    { path: '/refund-policy', priority: 0.3, changeFrequency: 'yearly' },
    { path: '/privacy-policy', priority: 0.3, changeFrequency: 'yearly' },
    { path: '/terms-of-service', priority: 0.3, changeFrequency: 'yearly' },
  ]

  return [
    ...staticRoutes.map((r) => ({
      // No lastModified on static pages: a build timestamp would claim every page changed on
      // every deploy, which teaches Google to ignore the field.
      url: `${SITE_URL}${r.path}`,
      changeFrequency: r.changeFrequency,
      priority: r.priority,
    })),
    // Only products that can actually be bought: a product with no sizes is an empty page.
    ...(await getProducts())
      .filter((p) => p.variants.some((v) => v.is_active))
      .map((p) => ({
      url: `${SITE_URL}/shop/${p.slug}`,
      lastModified: new Date(p.updated_at),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  ]
}
