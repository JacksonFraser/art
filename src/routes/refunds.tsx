import { createFileRoute } from '@tanstack/react-router'
import { Contact, Part, Policy, policyHead } from '#/components/Policy'
import { promises } from '#/lib/business'
import { Link, OutsideLink } from '#/ui'

export const Route = createFileRoute('/refunds')({
  head: () => policyHead('/refunds'),
  component: Refunds,
})

function Refunds() {
  return (
    <Policy
      title="Refunds"
      lead="We keep your money until the work arrives, so we can give it back if it doesn’t."
    >
      <Part id="all" title="You get all of it back if">
        <ul>
          <li>
            the artist hasn’t sent the work within {promises.sendWithinDays} days
            of your payment. This happens by itself.
          </li>
          <li>the artist tells us that they can’t send it.</li>
          <li>it never arrives.</li>
          <li>it arrives damaged.</li>
          <li>it isn’t what the artist’s page said it was.</li>
        </ul>
      </Part>

      <Part id="how" title="How to ask">
        <p>
          Open the order in <Link to="/collection">your collection</Link> and
          press “Something’s wrong”. Say what happened. The artist can read it
          too, and the money stays with us until it’s settled.
        </p>
        <p>
          Do this before you press “It arrived”, and within{' '}
          {promises.arrivesWithinDays} days of the artist sending it. After that
          it counts as arrived and the artist is paid.
        </p>
        <p>
          We may ask you for photos, or to send the work back. If it was damaged
          or wrong, you don’t pay to return it.
        </p>
      </Part>

      <Part id="later" title="If you find a fault later">
        <p>
          Write to us at <Contact />, even if the artist has been paid. You may
          still have a right to a refund, and we’ll take it up with the artist.
        </p>
      </Part>

      <Part id="mind" title="If you change your mind">
        <p>
          Until you’ve paid, you can cancel and nothing is charged. Once you’ve
          paid, neither the artist nor we have to give a refund because you
          changed your mind. If the work hasn’t been sent, you can ask the
          artist, who may choose to call off the sale.
        </p>
      </Part>

      <Part id="auctions" title="If you won it in an auction">
        <p>
          You can’t take back a winning bid. If the work doesn’t arrive, or
          arrives damaged or wrong, you get your money back as you would with
          any other sale.
        </p>
      </Part>

      <Part id="back" title="How the money comes back">
        <p>
          It goes to the card you paid with, all of it, delivery included. Your
          bank can take a few days to show it.
        </p>
      </Part>

      <Part id="law" title="Your rights under the law">
        <p>
          When an artist sells as a business, the Australian Consumer Law
          guarantees that the work is of acceptable quality and matches its
          description. If there’s a major problem, you can choose a refund or a
          replacement, though most work here is one of a kind. For a smaller
          one, the artist can fix it instead.
        </p>
        <p>
          Some of those guarantees don’t cover a one-off private sale or some
          auctions. The promises on this page cover every sale here, and nothing
          on it takes away a right that the law gives you. The{' '}
          <OutsideLink href="https://www.accc.gov.au/consumers/buying-products-and-services/consumer-rights-and-guarantees">
            ACCC explains your rights
          </OutsideLink>
          .
        </p>
      </Part>

      <Part id="artists" title="If you’re the artist">
        <p>
          When a sale is refunded, you aren’t paid for it. The work comes off
          sale until you give it a price again. If the patron already has it, we
          ask them to send it back to you.
        </p>
      </Part>
    </Policy>
  )
}
