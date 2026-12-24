import { useState } from 'react'

/** For steps that can't be undone: the first press only asks. */
export function ConfirmButton({
  label,
  question,
  confirm,
  disabled,
  onConfirm,
}: {
  label: string
  question: string
  confirm: string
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
        className="text-link cursor-pointer"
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
        Keep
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
