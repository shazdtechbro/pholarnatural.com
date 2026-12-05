import { apiClient } from './client'

/** How the store charges cards. A CAD catalogue paid through Bachs is charged in USD. */
export interface PaymentInfo {
  provider: string
  environment: string
  currency: string
  charge_currency: string
  fx: { base: string; quote: string; cad_per_usd: string; date: string; source: string } | null
  fx_unavailable?: boolean
  sandbox: boolean
  configured: boolean
}

export const getPaymentInfo = () => apiClient<PaymentInfo>('/api/v1/payments/info')

/** What a purchase record says was actually charged (null when charged in its own currency). */
export interface ChargeDetails {
  charge_currency?: string | null
  charge_amount_cents?: number | null
  fx_rate?: string | null
  fx_rate_date?: string | null
  fx_source?: string | null
}

/**
 * Indicative USD amount for display only. The server converts with the same official rate and
 * half-up rounding when the checkout is created, and that locked figure is what is charged.
 */
export function estimateCharge(cents: number, cadPerUsd: string): number {
  const rate = Number(cadPerUsd)
  if (!Number.isFinite(rate) || rate <= 0 || cents <= 0) return 0
  return Math.max(1, Math.round(cents / rate))
}
