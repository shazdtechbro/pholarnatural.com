import type { Metadata } from 'next'
import localFont from 'next/font/local'
import './globals.css'
import ToastViewport from '@/components/Toast'
import { CustomerProvider } from '@/context/CustomerContext'
import { CartProvider } from '@/context/CartContext'
import { ToastProvider } from '@/context/ToastContext'
import { SITE_URL, BUSINESS } from '@/lib/config'

const playfair = localFont({
  src: './fonts/playfair-display-latin-wght-normal.woff2',
  variable: '--font-playfair',
  weight: '600 700',
  style: 'normal',
  fallback: ['Georgia', 'serif'],
  display: 'swap',
})

const montserrat = localFont({
  src: './fonts/montserrat-latin-wght-normal.woff2',
  variable: '--font-montserrat',
  weight: '400 700',
  style: 'normal',
  display: 'swap',
})

const DEFAULT_TITLE = 'Pholar Natural | Natural Hair Care & Braiding Salon in Toronto, Canada'
const DEFAULT_DESCRIPTION =
  'Natural hair care rooted in African tradition. Shop botanical hair oil and shampoo shipped across Canada, and book braids, cornrows, twists and hair treatments in Toronto.'

/** Set GOOGLE_SITE_VERIFICATION / BING_SITE_VERIFICATION only when using the HTML-tag method. */
const googleVerification = process.env.GOOGLE_SITE_VERIFICATION?.trim()
const bingVerification = process.env.BING_SITE_VERIFICATION?.trim()

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: DEFAULT_TITLE,
    template: '%s | Pholar Natural',
  },
  description: DEFAULT_DESCRIPTION,
  applicationName: BUSINESS.name,
  category: 'beauty',
  creator: BUSINESS.name,
  publisher: BUSINESS.name,
  manifest: '/manifest.json',
  icons: { icon: '/favicon.png', apple: '/apple-touch-icon.png' },
  alternates: { canonical: '/' },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  // Stops iOS turning prices and order numbers into phone links.
  formatDetection: { telephone: false, address: false, email: false },
  ...((googleVerification || bingVerification) && {
    verification: {
      ...(googleVerification && { google: googleVerification }),
      ...(bingVerification && { other: { 'msvalidate.01': bingVerification } }),
    },
  }),
  // Regional signals for Canadian search (Ontario / Toronto).
  other: {
    'geo.region': `CA-${BUSINESS.address.region}`,
    'geo.placename': BUSINESS.address.locality,
  },
  openGraph: {
    type: 'website',
    siteName: BUSINESS.name,
    locale: 'en_CA',
    url: SITE_URL,
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    images: [{ url: '/images/og-default.jpg', width: 1200, height: 630, alt: 'Pholar Natural — natural hair care & braiding salon in Toronto, Canada' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    images: ['/images/og-default.jpg'],
  },
}

/**
 * Root layout — document shell and the providers shared by both the storefront and the admin.
 *
 * The storefront chrome (navbar, footer, cookie banner) lives in `(site)/layout.tsx`, not here,
 * so the admin dashboard under `(admin)/` does not inherit it.
 *
 * `data-scroll-behavior="smooth"` is required alongside the `scroll-smooth` class in Next 16:
 * the router no longer suppresses smooth scrolling during route transitions, so without this
 * attribute every navigation animates its scroll instead of jumping.
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en-CA"
      data-scroll-behavior="smooth"
      className={`${playfair.variable} ${montserrat.variable} scroll-smooth`}
    >
      <body className="bg-background font-body-md text-on-surface overflow-x-hidden">
        <ToastProvider>
          <CustomerProvider>
          <CartProvider>
            {children}
            <ToastViewport />
          </CartProvider>
          </CustomerProvider>
        </ToastProvider>
      </body>
    </html>
  )
}
