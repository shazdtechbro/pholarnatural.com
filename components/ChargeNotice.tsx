'use client'

import { useEffect, useState } from 'react'
import { Info } from 'lucide-react'
import { formatPrice } from '@/lib/format'
import { estimateCharge, getPaymentInfo, type ChargeDetails, type PaymentInfo } from '@/lib/api/payments'

function trimRate(rate: string) {
  return String(Number(rate))
}

/**
 * Before payment: tells the customer their CAD total is charged in USD, roughly how much, and at
 * which official rate. Renders nothing when the store charges in its own currency.
 */
export function ChargeEstimate({ amountCents, label = 'total' }: { amountCents: number; label?: string }) {
  const [info, setInfo] = useState<PaymentInfo | null>(null)
  useEffect(() => {
    let live = true
    getPaymentInfo()
      .then((value) => live && setInfo(value))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])
  if (!info?.charge_currency || info.charge_currency === info.currency) return null
  return (
    <p
      className="mt-4 flex gap-2 rounded-xl bg-surface-container-lowest px-4 py-3 font-body-md text-[12px] text-on-surface-variant"
      aria-live="polite"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <span>
        {info.fx ? (
          <>
            Your card is charged in US dollars: about{' '}
            <strong className="text-on-surface">{formatPrice(estimateCharge(amountCents, info.fx.cad_per_usd), 'USD')}</strong>{' '}
            for this {formatPrice(amountCents)} {label}, at 1 USD = {trimRate(info.fx.cad_per_usd)} {info.currency} (
            {info.fx.source}, {info.fx.date}). The exact amount is fixed when you continue. Your bank may add a foreign
            transaction fee.
          </>
        ) : (
          <>
            Prices are in {info.currency}; your card is charged the equivalent in US dollars at the Bank of Canada rate.
            Your bank may add a foreign transaction fee.
          </>
        )}
      </span>
    </p>
  )
}

/** After payment: the exact USD amount charged and the recorded rate. */
export function ChargeReceipt({ record, className = '' }: { record: ChargeDetails & { currency?: string }; className?: string }) {
  if (!record.charge_currency || record.charge_amount_cents == null || record.charge_currency === record.currency) return null
  return (
    <p className={`font-body-md text-[13px] text-on-surface-variant ${className}`}>
      Charged {formatPrice(record.charge_amount_cents, record.charge_currency)}
      {record.fx_rate ? ` at 1 ${record.charge_currency} = ${trimRate(record.fx_rate)} ${record.currency ?? 'CAD'}` : ''}
      {record.fx_source && record.fx_rate_date ? ` (${record.fx_source}, ${record.fx_rate_date})` : ''}.
    </p>
  )
}
