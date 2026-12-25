import { createFileRoute } from '@tanstack/react-router'
import {
  Abn,
  Contact,
  GalleryName,
  Part,
  Policy,
  policyHead,
} from '#/components/Policy'
import { promises } from '#/lib/business'
import { Link, OutsideLink } from '#/ui'

export const Route = createFileRoute('/privacy')({
  head: () => policyHead('/privacy'),
  component: Privacy,
})

function Privacy() {
  return (
    <Policy
      title="Privacy"
      lead="What we know about you, why, and who else sees it. We don’t sell it, show ads or track you."
    >
      <Part id="us" title="Who we are">
        <p>
          Art is run by <GalleryName /> (ABN <Abn />
          ). Write to <Contact /> about anything on this page. You can look
          around the gallery without telling us who you are.
        </p>
      </Part>

      <Part id="what" title="What we keep">
        <ul>
          <li>
            <b>When you sign in:</b> your email address and your Google account’s
            ID number. Google also sends us your name and picture, and we don’t
            keep them. We never see your password.
          </li>
          <li>
            <b>If you’re an artist:</b> your name, where you work, what you say
            about yourself, your artworks, and your account number at Stripe.
          </li>
          <li>
            <b>If you’re a patron:</b> your name, email address and delivery
            address, and the brand and last four digits of a card you save.
          </li>
          <li>
            <b>When something sells:</b> the price, the delivery details, the
            tracking number, your bids, and anything you report as wrong.
          </li>
          <li>
            <b>When you visit:</b> the companies that run the site for us keep
            short logs, which can include your internet address.
          </li>
        </ul>
        <p>
          We get all of this from you, Google or Stripe. Stripe keeps full card
          numbers, bank details and ID. We never have them.
        </p>
      </Part>

      <Part id="why" title="Why we keep it">
        <p>
          To run your account, show artists’ work, take and make payments,
          deliver what’s sold, write to you about it, settle problems, stop
          fraud, and keep the records that tax law asks for. We don’t use it for
          anything else, and we don’t send advertising.
        </p>
      </Part>

      <Part id="who" title="Who can see it">
        <ul>
          <li>
            <b>Everyone:</b> an artist’s name, where they work, what they say
            about themselves, and their work. Never anyone’s email address.
          </li>
          <li>
            <b>The artist you buy from:</b> your name, email address and delivery
            address, and what you say if you report a problem.
          </li>
          <li>
            <b>The patron who buys from you:</b> your name and the tracking
            number.
          </li>
          <li>
            <b>Other bidders:</b> how much was bid, and not who bid it.
          </li>
          <li>
            <b>The people who run the gallery:</b> your email address, your
            orders, and problems you report.
          </li>
        </ul>
        <p>
          We also share it if the law makes us, such as for a court or the
          police.
        </p>
      </Part>

      <Part id="companies" title="Companies that work for us">
        <ul>
          <li>
            <b>Google</b> signs you in.
          </li>
          <li>
            <b>Convex</b> stores the gallery’s data and pictures.
          </li>
          <li>
            <b>Vercel</b> runs the website.
          </li>
          <li>
            <b>Stripe</b> takes payments and pays artists.
          </li>
          <li>
            <b>Resend</b> sends our emails.
          </li>
        </ul>
        <p>
          They keep and handle this information in the United States, and some of
          them in other countries too. Each has a privacy policy of its own.
        </p>
      </Part>

      <Part id="browser" title="What’s kept in your browser">
        <p>
          Only what keeps you signed in. It goes when you sign out. There’s no
          advertising and nothing that follows you to other sites.
        </p>
      </Part>

      <Part id="long" title="How long we keep it">
        <ul>
          <li>Your account and pages: until you ask us to close them.</li>
          <li>
            Orders: for at least five years, which is how long tax law asks us to
            keep records.
          </li>
          <li>
            Copies of emails we sent you: {promises.keepEmailsForDays} days.
          </li>
        </ul>
      </Part>

      <Part id="yours" title="Seeing, fixing or deleting it">
        <p>
          You can change your name, email address, delivery address and page from{' '}
          <Link to="/account">your account</Link>. For a copy of everything, a
          correction, or to have it deleted, write to <Contact />. We’ll answer
          within 30 days, and it’s free. If we have to say no to part of it,
          we’ll tell you why.
        </p>
      </Part>

      <Part id="safe" title="Keeping it safe">
        <p>
          Apart from an artist you buy from, only the people who run the gallery
          can reach your private details. The site checks who’s asking every
          time. If a leak could seriously harm
          you, we’ll tell you and the privacy regulator.
        </p>
        <p>The gallery is for people who are 18 or older.</p>
      </Part>

      <Part id="complain" title="If you’re not happy">
        <p>
          Write to <Contact /> first, and we’ll answer within 30 days. If that
          doesn’t settle it, you can complain to the{' '}
          <OutsideLink href="https://www.oaic.gov.au/privacy/privacy-complaints/lodge-a-privacy-complaint-with-us">
            Office of the Australian Information Commissioner
          </OutsideLink>
          .
        </p>
      </Part>
    </Policy>
  )
}
