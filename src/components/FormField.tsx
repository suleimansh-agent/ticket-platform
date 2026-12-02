import type { ReactNode } from 'react'

interface FieldProps {
  label: string
  name: string
  error?: string
  hint?: string
  /** Keeps the field in the form (so it is still sent) without showing it. */
  hidden?: boolean
  /** Renders the control; receives the props that link it to its label, hint and error. */
  children: (control: { id: string; name: string; 'aria-invalid'?: true; 'aria-describedby'?: string }) => ReactNode
}

/** A labelled form control with an optional hint and error message. */
export function Field({ label, name, error, hint, hidden, children }: FieldProps) {
  const id = `field-${name}`
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined
  return (
    <div className={error ? 'field field--error' : 'field'} hidden={hidden}>
      <label htmlFor={id}>{label}</label>
      {hint && (
        <p id={`${id}-hint`} className="field__hint">
          {hint}
        </p>
      )}
      {children({ id, name, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy })}
      {error && (
        <p id={`${id}-error`} className="field__error">
          {error}
        </p>
      )}
    </div>
  )
}

export function FormAlert({ errors }: { errors: Record<string, string> }) {
  const count = Object.keys(errors).length
  if (count === 0) return null
  return (
    <div className="form-alert" role="alert">
      {errors.form ?? (count === 1 ? 'Please fix the field marked below.' : 'Please fix the fields marked below.')}
    </div>
  )
}
