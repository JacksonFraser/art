import { createFileRoute } from '@tanstack/react-router'
import {
  Abn,
  Contact,
  GalleryName,
  Part,
  Policy,
  Share,
  State,
  policyHead,
} from '#/components/Policy'
import { promises } from '#/lib/business'
import { Link, OutsideLink } from '#/ui'

export const Route = createFileRoute('/terms')({
  head: () => policyHead('/terms'),
  component: Terms,
})

function Terms() {
  return (
    <Policy
      title="Terms"
      lead="The rules for showing, buying and selling work at Art."
    >
      <Part id="us" title="Who we are">
        <p>
          Art is run by <GalleryName /> (ABN <Abn />
          ). “We” and “the gallery” mean them. Write to us at <Contact />.
        </p>
        <p>
          By registering, buying, bidding or selling here, you agree to these
          terms, our <Link to="/refunds">refund policy</Link> and our{' '}
          <Link to="/privacy">privacy policy</Link>.
        </p>
      </Part>

      <Part id="what" title="What the gallery does">
        <p>
          Artists show and sell their own work here. When you buy a work, you’re
          buying it from the artist, not from us.
        </p>
        <p>
          We run the site and take the payment for the artist. We keep the money
          until the work arrives, then pay the artist their share.
        </p>
      </Part>

      <Part id="account" title="Your account">
        <ul>
          <li>You sign in with a Google account that’s your own.</li>
          <li>
            One account can register as an artist, as a patron, or as both. You
            can’t buy or bid on your own work.
          </li>
          <li>You have to be 18 or older to buy, bid or sell.</li>
          <li>Keep your details true, and tell us if someone else gets in.</li>
        </ul>
      </Part>

      <Part id="artists" title="If you sell work">
        <ul>
          <li>
            Only show work that you made and have the right to sell. Each one has
            to be one of a kind.
          </li>
          <li>
            Describe it truthfully: what it’s made of, its size, its year and any
            damage. The picture has to be of the work itself.
          </li>
          <li>
            You keep the copyright. You let us show your pictures and words in
            the gallery for as long as they’re up.
          </li>
          <li>The price you set includes delivery anywhere in Australia.</li>
          <li>
            Pack it well, send it within {promises.sendWithinDays} days of the
            payment, and mark it as sent. Otherwise the patron gets their money
            back.
          </li>
          <li>
            We keep <Share /> of the price. The rest is yours once the work
            arrives. If the patron says nothing, it counts as arrived{' '}
            {promises.arrivesWithinDays} days after you sent it.
          </li>
          <li>
            Stripe pays you. It checks who you are and has{' '}
            <OutsideLink href="https://stripe.com/au/legal/connect-account">
              an agreement of its own
            </OutsideLink>
            .
          </li>
          <li>Any tax on what you earn, GST included, is yours to pay.</li>
        </ul>
      </Part>

      <Part id="buying" title="If you buy work">
        <ul>
          <li>
            Prices are in Australian dollars and include delivery. We only
            deliver in Australia.
          </li>
          <li>
            When you start to buy, the work is held for you for{' '}
            {promises.payWithinMinutes} minutes. It’s yours once your payment
            goes through.
          </li>
          <li>
            Tell us when it arrives, and only if it’s all right. That pays the
            artist.
          </li>
          <li>
            If you say nothing, it counts as arrived {promises.arrivesWithinDays}{' '}
            days after the artist sent it. So if it’s late or something’s wrong,
            tell us before then.
          </li>
        </ul>
      </Part>

      <Part id="auctions" title="Auctions">
        <ul>
          <li>
            A bid is a promise to buy the work for that much. You can’t take it
            back.
          </li>
          <li>
            You save a card before you bid. If you win, we charge it as soon as
            the auction ends.
          </li>
          <li>
            If your bank refuses, you have {promises.winnerPaysWithinDays} days
            to pay another way. After that the artist can sell it to someone
            else.
          </li>
          <li>
            Each bid has to beat the last by a set step. A bid in the last five
            minutes adds five more.
          </li>
          <li>
            An artist can set a lowest price. We say that there is one and
            whether it’s been reached. If it isn’t, the work doesn’t sell.
          </li>
          <li>
            An artist can stop an auction until somebody bids. We can stop one at
            any time if something looks wrong, and then nobody is charged.
          </li>
          <li>
            Never bid on your own work, or ask anyone to push up its price.
          </li>
        </ul>
      </Part>

      <Part id="wrong" title="When something goes wrong">
        <p>
          The <Link to="/refunds">refund policy</Link> says when you get your
          money back. Tell us first, and we’ll look at what both sides say before
          any money moves.
        </p>
      </Part>

      <Part id="removing" title="What we can take down">
        <p>
          We can hide or remove a work or an artist’s page if it breaks these
          terms or the law, or if somebody else says they own the work and has a
          fair reason. We’ll tell you why, unless the law stops us, and you can
          ask us to look again.
        </p>
        <p>Work that’s already sold still has to be sent or refunded.</p>
      </Part>

      <Part id="rights" title="Your rights">
        <p>
          The Australian Consumer Law gives you rights that nobody can sign away.
          Nothing in these terms limits them, for what you buy here or for the
          service we give you.
        </p>
        <p>
          We work to keep the gallery running, but we can’t promise that it will
          never be down.
        </p>
      </Part>

      <Part id="leaving" title="Leaving, and changes">
        <p>
          You can stop using the gallery at any time. Write to us and we’ll close
          your account once your sales and orders are finished.
        </p>
        <p>
          If we change these terms, we’ll say so here before the change starts.
          Orders and auctions that have already begun keep the terms they began
          with.
        </p>
        <p>
          The law of <State />, Australia, applies to these terms.
        </p>
      </Part>
    </Policy>
  )
}
