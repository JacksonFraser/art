interface Delivery {
  name: string
  line1: string
  line2?: string
  city: string
  state: string
  postcode: string
}

export function Address({ to }: { to: Delivery }) {
  const town = [to.city, to.state, to.postcode].filter(Boolean).join(' ')
  return (
    <address className="not-italic">
      {[to.name, to.line1, to.line2, town].filter(Boolean).map((line, i) => (
        <span key={i} className="block">
          {line}
        </span>
      ))}
    </address>
  )
}
