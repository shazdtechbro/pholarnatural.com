import type { Metadata } from 'next'

/**
 * Transactional page: kept out of search results. The metadata lives in a layout because
 * `page.tsx` is a Client Component, which cannot export `metadata`. robots.txt deliberately
 * does NOT block this path — a crawler has to fetch the page to see the noindex.
 */
export const metadata: Metadata = {
  title: 'Your Cart',
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
