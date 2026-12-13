/**
 * Parse what an admin types into a money box ("25", "25.5", "25,50", "$ 9.95", "") into whole cents.
 * Returns null while the text is not a valid amount, so the caller keeps the last good value.
 */
export function parseMoneyInput(text: string): number | null {
  const t = text.replace(/[\s$]/g, '').replace(',', '.')
  if (t === '' || t === '.') return 0
  if (!/^\d*\.?\d{0,2}$/.test(t)) return null
  return Math.round(Number(t) * 100)
}

/** Cents as the text shown in a money box: 2500 -> "25", 995 -> "9.95", 0 -> "" (an empty box, not "0"). */
export function centsToMoneyInput(cents: number): string {
  if (!cents) return ''
  return (cents / 100).toFixed(2).replace(/\.00$/, '')
}
