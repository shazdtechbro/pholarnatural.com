import type { Metadata } from 'next'
import ShopBrowser from '@/components/ShopBrowser'
import Newsletter from '@/components/Newsletter'
import { getProducts } from '@/lib/api/products'
import { CURRENCY } from '@/lib/config'

export const metadata: Metadata = {
  title: 'Natural Hair Products — Hair Oil & Shampoo, Shipped Across Canada',
  description:
    "Shop Pholar Natural's botanical hair care: Restorative Hair Oil and Botanical Cleanse Shampoo for natural, curly and coily hair. Made with African botanicals, shipped across Canada and worldwide.",
  alternates: { canonical: '/shop' },
  openGraph: {
    title: 'Natural Hair Products — Hair Oil & Shampoo, Shipped Across Canada | Pholar Natural',
    description: 'Botanical hair oil and shampoo for natural hair, shipped across Canada.',
    url: '/shop',
  },
}

export default async function ShopPage() {
  const products = await getProducts()

  return (
    <div className="mx-auto max-w-7xl px-5 py-16 md:px-16">
      <header className="mb-12 text-center md:text-left">
        <h1 className="font-headline-display text-headline-lg-mobile text-primary md:text-headline-display">
          The Shop
        </h1>
        <p className="mt-4 max-w-2xl font-body-lg text-body-lg text-on-surface-variant">
          Curated botanical formulations rooted in African tradition and refined by clinical
          excellence. Experience the ritual of natural hair care.
        </p>
        <p className="mt-2 font-label-sm text-label-sm uppercase tracking-wider text-secondary">
          All prices in {CURRENCY}
        </p>
      </header>

      <ShopBrowser products={products} cardImages={{}} />
      <Newsletter />
    </div>
  )
}
