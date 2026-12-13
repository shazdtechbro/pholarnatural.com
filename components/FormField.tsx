'use client'

import { useId, useState, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { AlertCircle } from 'lucide-react'
import { centsToMoneyInput, parseMoneyInput } from '@/lib/money-input'

interface BaseProps {
  label: string
  error?: string
  hint?: string
  required?: boolean
  className?: string
}

/**
 * Labelled input with inline validation messaging.
 *
 * Every field in this codebase goes through here so the rules from doc §1.1.5 hold everywhere:
 * a real visible `<label>` (never placeholder-only), the error wired to the input via
 * `aria-describedby`, and `aria-invalid` set so the failure is announced rather than only
 * shown in red.
 */
export function Field({
  label,
  error,
  hint,
  required,
  className = '',
  ...props
}: BaseProps & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  const errorId = `${id}-error`
  const hintId = `${id}-hint`

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-label-sm text-label-sm font-semibold text-on-surface">
        {label}
        {required && (
          <span className="ml-1 text-error" aria-hidden="true">
            *
          </span>
        )}
        {!required && <span className="ml-2 font-normal text-on-surface-variant">(optional)</span>}
      </label>
      {hint && (
        <p id={hintId} className="mb-1.5 font-body-md text-[12px] text-on-surface-variant">
          {hint}
        </p>
      )}
      <input
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={[error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined}
        className={`w-full rounded-xl border bg-surface-container-lowest px-4 py-3 font-body-md text-body-md text-on-surface placeholder:text-outline ${
          error ? 'border-error' : 'border-outline-variant'
        }`}
        {...props}
      />
      {error && (
        <p id={errorId} className="mt-1.5 flex items-center gap-1.5 font-body-md text-[13px] text-error">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  )
}

/**
 * Dollar amount input that reports whole cents. It keeps the text as typed (an empty box, a trailing
 * dot, a comma as the decimal point) instead of rebuilding it from cents on every keystroke, which
 * snapped the box back to "0".
 */
export function MoneyField({
  cents,
  onCents,
  ...props
}: BaseProps &
  Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
    cents: number
    onCents: (cents: number) => void
  }) {
  const [text, setText] = useState(() => centsToMoneyInput(cents))
  const [shownCents, setShownCents] = useState(cents)
  if (cents !== shownCents) {
    // The amount was changed from outside (form reset, saved data loaded): show it.
    setShownCents(cents)
    setText(centsToMoneyInput(cents))
  }

  return (
    <Field
      {...props}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      pattern="\s*\$?\s*\d*[.,]?\d{0,2}\s*"
      title="An amount such as 25 or 25.50"
      value={text}
      onChange={(e) => {
        setText(e.target.value)
        const next = parseMoneyInput(e.target.value)
        if (next !== null) {
          setShownCents(next)
          onCents(next)
        }
      }}
    />
  )
}

export function TextareaField({
  label,
  error,
  required,
  className = '',
  ...props
}: BaseProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  const errorId = `${id}-error`

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-label-sm text-label-sm font-semibold text-on-surface">
        {label}
        {required && (
          <span className="ml-1 text-error" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <textarea
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={`w-full rounded-xl border bg-surface-container-lowest px-4 py-3 font-body-md text-body-md text-on-surface placeholder:text-outline ${
          error ? 'border-error' : 'border-outline-variant'
        }`}
        {...props}
      />
      {error && (
        <p id={errorId} className="mt-1.5 flex items-center gap-1.5 font-body-md text-[13px] text-error">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  )
}

/** Groups related fields with a visible legend, so the form has structure for screen readers. */
export function FieldSet({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-4">
      <legend className="mb-4 font-headline-md text-headline-md text-primary">{legend}</legend>
      {children}
    </fieldset>
  )
}
