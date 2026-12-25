# Art

An online gallery where anyone can show and sell their work. Every work is one of a kind.

It runs on Node, with [TanStack Start](https://tanstack.com/start) for the pages, [Convex](https://docs.convex.dev) for the data, pictures and rules, and [Convex Auth](https://docs.convex.dev/auth/convex-auth/) for signing in with Google.

## Set it up

You need Node 24.

1. **Start Convex.** This makes the backend and writes its address to `.env.local`. It can run on your computer without an account. It stops and asks for the Google settings, which come next.

   ```bash
   npm install
   npx convex dev
   ```

2. **Make a Google sign-in client.** In the [Google Cloud console](https://console.cloud.google.com/auth/clients), create an OAuth client of the type "Web application". Give it one redirect URI: the address this prints, followed by `/oauth/google/callback`.

   ```bash
   npx convex env get CONVEX_SITE_URL
   ```

3. **Give Convex the settings.** They stay in Convex and never go in this repo, which is public. `GALLERY_ADMINS` lists the Google addresses that can hide and remove work, split by commas.

   ```bash
   npx convex env set AUTH_GOOGLE_CLIENT_ID "your client id"
   npx convex env set AUTH_GOOGLE_CLIENT_SECRET "your client secret"
   npx convex env set SITE_URL http://localhost:3000
   npx convex env set GALLERY_ADMINS "you@example.com"
   ```

4. **Run it.** Keep `npx convex dev` going in one terminal, and use another for these. `npm run seed` hangs ten invented artworks, and only in an empty gallery.

   ```bash
   npm run seed
   npm run dev
   ```

The gallery is then at http://localhost:3000. `npm test` checks the rules, `npm run typecheck` checks the types, and `npm run lint` checks `convex/` against Convex's own rules (`node_modules/convex/docs/linting/overview.mdx`). All three run on every pull request.

## The live backend

A push to `master` that changes `convex/` tests the code and puts it on the live Convex project (`.github/workflows/deploy-convex.yml`). The deploy key is the secret `CONVEX_DEPLOY_KEY` in the GitHub environment `prod`. Runs from pull requests never get it, and the logs are public, so never print a setting's value there.

- The live address is `https://colorful-stork-59.convex.cloud`.
- The live redirect URI for Google is `https://colorful-stork-59.convex.site/oauth/google/callback`.
- Google sign-in is set up there. Google accepts the client, and the two settings are only ever changed in the Convex dashboard.

## The live website

The site is at https://art-gallery-psi-beryl.vercel.app. It runs on [Vercel](https://vercel.com/docs/frameworks/full-stack/tanstack-start). `vercel.json` picks the framework and a region, so importing the repo needs one environment variable, for Production and Preview:

- `VITE_CONVEX_URL`: `https://colorful-stork-59.convex.cloud`. It isn't a secret. Every visitor's browser connects to it.

Vercel builds production from `master`. Its free plan is for personal and non-commercial sites only, so move to Pro before setting `BUYING`.

Then set these in the Convex dashboard, under the production environment variables:

- `SITE_URL`: the site's full address, with no slash at the end. Google sign-in fails until it matches, because people are only ever sent back there, so sign-in doesn't work on Vercel's preview addresses. Change it if the site moves to its own domain. Google needs no change, because it sends people to Convex first.
- `GALLERY_ADMINS`: the Google address that can hide and remove work. Set it before strangers can join.

## Payments

[Stripe](https://docs.stripe.com/connect/separate-charges-and-transfers) takes the payments and pays the artists. The patron pays the gallery on Stripe's page. The gallery keeps the money until the artwork arrives, then sends the artist the price minus its own share. The gallery pays Stripe's fees out of that share, and answers for refunds and disputes.

`awaitingPayment` → `paid` → `sent` → `arrived`, and then the artist is paid.

- An artist has to set up payouts with Stripe before their work can be bought.
- An artwork that isn't sent within 30 days is refunded. One that was sent counts as arrived after 14 days, unless the patron reports a problem.
- A reported problem or a bank dispute stops the clock until the gallery settles it, in `/manage` or in Stripe.
- Once an order has arrived it can only be paid out, and before that it can only be refunded, so its money never goes both ways.

### Auctions

An artist can auction a work instead of selling it outright. They choose where bidding starts, when it ends and, if they like, the lowest price they'll take.

- A patron saves a delivery address and a card before their first bid, and agrees to be charged if they win. They type the card on Stripe's page, and the gallery only keeps its brand and last four digits.
- Each bid has to beat the last by a step that grows with the price, from $5 to $100. A bid in the last five minutes adds five more.
- When the time is up, the winner's card is charged and it becomes an order like any other. If their bank refuses, they have two days to pay by hand before the work goes back to the artist.
- Bids can't be taken back. An artist can stop an auction until somebody bids, and after that only the gallery can, from `/manage`.

### Set up Stripe

Do this in a [sandbox](https://docs.stripe.com/sandboxes) first, where the money is pretend, and again for real when the gallery opens. Real and sandbox keys are different.

1. [Register the gallery](https://dashboard.stripe.com/connect) for Connect, which is the part of Stripe that pays other people.
2. Set the gallery's own [payout schedule](https://dashboard.stripe.com/settings/payouts) to manual. Otherwise Stripe sends the money to the gallery's bank before the artists have had their share.
3. On the [Webhooks](https://dashboard.stripe.com/webhooks) page, create an event destination for **Your account**, with the **Snapshot** payload and the newest API version. The endpoint URL is the address from `npx convex env get CONVEX_SITE_URL`, followed by `/stripe/webhook`. For the live backend that is `https://colorful-stork-59.convex.site/stripe/webhook`. It needs four events: `checkout.session.completed`, `charge.refunded`, `charge.dispute.created` and `charge.dispute.closed`.
4. Put these in Convex, and nowhere else:
   - `STRIPE_SECRET_KEY`: from the [API keys](https://dashboard.stripe.com/apikeys) page. Artists can set up payouts as soon as it's there.
   - `STRIPE_WEBHOOK_SECRET`: the signing secret of the destination from step 3.
   - `GALLERY_CUT_PERCENT`: the gallery's share of each sale, from 0 to 90.
5. Set `BUYING` to `open`. It does nothing while any of the others, or `SITE_URL`, is missing.

In a sandbox, the card `4242 4242 4242 4242` always pays, with any future date and any code. Buying takes two Google accounts, because nobody can buy their own work.

## Emails

People hear by email when something needs them or their money moves. [Resend](https://resend.com/docs) sends them, through [Convex's component](https://www.convex.dev/components/resend), which queues each one and tries again if Resend doesn't answer. All the words are in `convex/emails.ts`.

- **Patrons:** a payment came through, their work was sent, or they were refunded. Bidders hear that someone bid more, that they won, that their card was refused, or that the gallery stopped the auction.
- **Artists:** a work sold, has a problem, was paid out or was refunded, or an auction ended without a sale.
- **The gallery** (`GALLERY_ADMINS`): a patron reported a problem.

Nothing is sent until these are set up, and everything else works without them.

1. Open a Resend account. The free plan covers 3,000 emails a month, 100 a day at most.
2. Add a [domain](https://resend.com/domains) the gallery owns, and the DNS records it asks for. The `vercel.app` address can't be used. Without a domain, Resend only sends to the account's own address.
3. Make an [API key](https://resend.com/api-keys) with **Sending access** to that domain only.
4. Put these in Convex, and nowhere else:
   - `RESEND_API_KEY`: the key from step 3.
   - `EMAIL_FROM`: who the emails come from, such as `Art <hello@your-domain>`.

Convex keeps a copy of each email for 30 days, then deletes it.

## Terms, refunds and privacy

The three pages describe what the gallery does now, in plain words. Nobody with legal training has read them. They follow the [ACCC's guidance on consumer guarantees](https://www.accc.gov.au/consumers/buying-products-and-services/consumer-rights-and-guarantees) and the [OAIC's on privacy policies](https://www.oaic.gov.au/privacy/privacy-guidance-for-organisations-and-government-agencies/more-guidance/guide-to-developing-an-app-privacy-policy).

`src/lib/business.ts` holds the gaps: the gallery's legal name, ABN, contact address, state, share and the date. When they're filled in and a lawyer has read the pages, set `checked` to `true` and the draft notices go. The time limits come from the same file, and a test fails if the backend stops keeping to them.

Ask the lawyer about these, because they were choices and not facts:

- Whether the gallery is the artist's agent. It decides who the buyer's contract is with, and whether [an auction here](https://www.accc.gov.au/consumers/buying-products-and-services/consumer-rights-and-guarantees) keeps the usual consumer guarantees.
- Nothing limits what the gallery can owe someone.
- Everyone who buys, bids or sells has to be 18 or older.
- A buyer doesn't pay to return a damaged or wrong work. The page doesn't say whether the artist or the gallery does.
- After a work counts as arrived, a refund can only be made in Stripe, and the gallery has to get the artist's share back itself.
- Whether the Privacy Act covers the gallery yet, and whether naming the United States is enough. Vercel runs the site there. Check the Convex project's region in its dashboard.

Still to build once they're final: agreeing to the terms when someone registers, and keeping a record of it. Closing an account is done by hand.

## How it fits together

- `convex/schema.ts`: people, artists, patrons, artworks and orders.
- `convex/artworks.ts`, `convex/artists.ts`: what the public pages can read.
- `convex/access.ts`: who is asking. Selling takes an artist's registration and buying takes a patron's. One Google account can have both, and registers for each separately. Nobody can buy their own work.
- `convex/collection.ts`: what patrons can do with their details and the work they bought.
- `convex/studio.ts`: what artists can do with their own page and work.
- `convex/moderation.ts`: what the gallery can do to anyone's, from `/manage`. It doesn't matter what the gallery's own account has registered as.
- `convex/orders.ts`: where an order stands, from holding the artwork to the artist being paid. `convex/crons.ts` moves on forgotten ones every hour.
- `convex/payments.ts`: everything that moves money through Stripe. `convex/http.ts` is where Stripe's own messages come in.
- `convex/auctions.ts`: starting an auction, bidding, and picking the winner. `convex/cards.ts` is the card a bidder saves.
- `convex/payouts.ts`: an artist setting up how they get paid.
- `convex/sales.ts`: what artists see and do once a work has sold.
- `convex/emails.ts`: who is told what, and in which words. `convex/letters.ts` is how an email looks.
- `convex/stripe.ts`: the Stripe settings and time limits.
- `convex/model.ts`: `syncVisibility` is the one place that decides what the public can see.
- `src/routes`: one file for each page. Everything under `_account` depends on who is signed in: `/account` has a door for each side, `/studio` is for artists and `/collection` for patrons.
- `src/ui`: the shared parts every page is made of, such as page headings, forms, notices, cards and rows, built on [MUI](https://mui.com/material-ui/). The look is all in `theme.ts`. Pages import from `#/ui` and only say what's on them.
- `src/components/Policy.tsx`: the frame of the terms, refund and privacy pages.
- `src/components`: parts that know about the gallery, such as an artwork's card or the auction panel.

A Convex function runs as one transaction, so an artwork can't be sold to two people. That covers what the 2023 version planned separate services and Kafka messages for.

## Before it opens

- **Stripe.** Payments have only been tested against a pretend Stripe (`tests/fakeStripe.ts`). Go through a whole sale and a whole auction in a sandbox, and then one real small one.
- **Emails.** They've only been tested against a pretend Resend (`tests/fakeResend.ts`). Set them up as above, then check that each side hears about a sandbox sale. An artist isn't reminded when the 30 days to send a work are running out.
- **Delivery.** Only to Australia, and it's part of the price. Nothing works out postage.
- **Rules.** `/terms`, `/refunds` and `/privacy` are drafts, and say so until every line of `src/lib/business.ts` is filled in. See [the drafts](#terms-refunds-and-privacy).
- **Auction licences.** Some states license auctioneers, and Western Australia, Queensland and the Northern Territory covered art when a 2021 WA government paper compared them. Get advice on whether that takes in the gallery.
- **Tax.** Nothing adds GST or makes a tax invoice.
- **Samples.** Delete `convex/samples.ts` and `convex/seed.ts` once real work is in. They can't be bought.

The 2023 Java version is in the history, up to commit 9683beb.
