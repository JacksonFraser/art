import { useState } from 'react'

/** For steps that can't be undone: the first press only asks. */
export function ConfirmButton({
  label,
  question,
  confirm,
  keep = 'Keep',
  prominent,
  disabled,
  onConfirm,
}: {
  label: string
  question: string
  confirm: string
  /** What the way out says. */
  keep?: string
  /** For the one thing the page is asking for. */
  prominent?: boolean
  disabled?: boolean
  onConfirm: () => void
}) {
  const [asking, setAsking] = useState(false)
  if (!asking) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => setAsking(true)}
        className={prominent ? 'button' : 'text-link cursor-pointer'}
      >
        {label}
      </button>
    )
  }
  return (
    <span role="group" aria-label={question} className="inline-flex flex-wrap gap-x-4">
      <span>{question}</span>
      <button
        type="button"
        autoFocus
        onClick={() => setAsking(false)}
        className="text-link cursor-pointer"
      >
        {keep}
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setAsking(false)
          onConfirm()
        }}
        className="text-link cursor-pointer font-medium"
      >
        {confirm}
      </button>
    </span>
  )
}
