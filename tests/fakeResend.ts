/** Just enough of Resend to test against. It keeps what it's asked to send. */

export interface Sent {
  from: string
  to: string[]
  subject: string
  text: string
  html: string
}

/** Answers for Resend, and passes on everything else. */
export function fakeResend(others: typeof fetch) {
  const outbox: Sent[] = []
  let down = false
  const answer = async (input: RequestInfo | URL, init: RequestInit = {}) => {
    if (String(input) !== 'https://api.resend.com/emails/batch') {
      return others(input, init)
    }
    if (down) return new Response('down', { status: 503 })
    const emails = JSON.parse(String(init.body)) as Sent[]
    outbox.push(...emails)
    return Response.json({ data: emails.map((_, i) => ({ id: `sent_${i}` })) })
  }
  return {
    fetch: answer as typeof fetch,
    outbox,
    setDown: (value: boolean) => void (down = value),
  }
}
