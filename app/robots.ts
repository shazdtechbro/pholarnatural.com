import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/config'

/**
 * robots.txt (doc §1.1.2): allow everything public, point at the sitemap.
 *
 * Private and transactional pages (admin, account, cart, checkout, confirmations, payment
 * sandbox) are kept out of search with a `noindex` robots meta tag in their own metadata, NOT
 * with Disallow rules here: Google cannot see a noindex on a URL it is forbidden to crawl, and
 * a blocked URL can still be indexed from links pointing at it. Authentication, not robots.txt,
 * is what keeps the private pages private.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
