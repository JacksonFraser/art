/** The end of a long list, while there's more of it. */
export function ShowMore({
  disabled,
  onClick,
}: {
  disabled: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="text-link mt-20 inline-block cursor-pointer py-2 text-lg"
    >
      Show more
    </button>
  )
}
