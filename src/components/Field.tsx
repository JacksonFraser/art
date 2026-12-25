import type { ComponentProps, ReactNode } from 'react'
import { useId } from 'react'

function Labelled({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: (ids: { id: string; 'aria-describedby'?: string }) => ReactNode
}) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      {children({ id, 'aria-describedby': hint && `${id}-hint` })}
      {hint && (
        <p id={`${id}-hint`} className="mt-2 text-sm text-grey">
          {hint}
        </p>
      )}
    </div>
  )
}

interface Extra {
  label: string
  hint?: string
}

export function Field({ label, hint, ...props }: Extra & ComponentProps<'input'>) {
  return (
    <Labelled label={label} hint={hint}>
      {(ids) => <input {...ids} {...props} className="field" />}
    </Labelled>
  )
}

export function TextArea({
  label,
  hint,
  ...props
}: Extra & ComponentProps<'textarea'>) {
  return (
    <Labelled label={label} hint={hint}>
      {(ids) => <textarea {...ids} rows={4} {...props} className="field" />}
    </Labelled>
  )
}

export function Select({
  label,
  hint,
  ...props
}: Extra & ComponentProps<'select'>) {
  return (
    <Labelled label={label} hint={hint}>
      {(ids) => <select {...ids} {...props} className="field" />}
    </Labelled>
  )
}

export function Problem({ children }: { children: string | null }) {
  return (
    <p role="alert" className="font-medium empty:hidden">
      {children}
    </p>
  )
}
