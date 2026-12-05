import type { Metadata } from 'next'
import Hero from '@/components/Hero'
import Products from '@/components/Products'
import Services from '@/components/Services'
import About from '@/components/About'
import Testimonials from '@/components/Testimonials'
import CTA from '@/components/CTA'

export const metadata: Metadata = {
  // Absolute so the template doesn't append "| Pholar Natural" twice.
  title: { absolute: 'Pholar Natural | Natural Hair Care & Braiding Salon in Toronto, Canada' },
  description:
    'Natural hair care rooted in African tradition. Shop Restorative Hair Oil and Botanical Cleanse Shampoo with shipping across Canada, and book braids, cornrows, twists and hair treatments in Toronto.',
  alternates: { canonical: '/' },
}

/**
 * Homepage.
 *
 * This is a Server Component. The page previously rendered as a single 391-line `'use client'`
 * file; each section is now its own component and only the genuinely interactive leaves
 * (ProductCard, the animation primitives) ship JavaScript.
 */
export default function Home() {
  return (
    <>
      <Hero />
      <Products />
      <Services />
      <About />
      <Testimonials />
      <CTA />
    </>
  )
}
