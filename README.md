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

The gallery is then at http://localhost:3000. `npm test` checks the rules, and `npm run typecheck` checks the types.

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

## How it fits together

- `convex/schema.ts`: people, artists, patrons, artworks and orders.
- `convex/artworks.ts`, `convex/artists.ts`: what the public pages can read.
- `convex/access.ts`: who is asking. Selling takes an artist's registration and buying takes a patron's. One Google account can have both, and registers for each separately. Nobody can buy their own work.
- `convex/collection.ts`: what patrons can do with their details and the work they bought.
- `convex/studio.ts`: what artists can do with their own page and work.
- `convex/moderation.ts`: what the gallery can do to anyone's, from `/manage`. It doesn't matter what the gallery's own account has registered as.
- `convex/orders.ts`: holding an artwork while someone pays, and marking it sold.
- `convex/model.ts`: `syncVisibility` is the one place that decides what the public can see.
- `src/routes`: one file for each page. Everything under `_account` depends on who is signed in: `/account` has a door for each side, `/studio` is for artists and `/collection` for patrons.

A Convex function runs as one transaction, so an artwork can't be sold to two people. That covers what the 2023 version planned separate services and Kafka messages for.

## Before it opens

- **Payments.** Orders stop just before payment, and nobody can start one until `BUYING` is set to `open`. The provider's page opens from `src/routes/_account/orders/$id.tsx`, and its confirmation calls `orders.markPaid`. Artists also need a way to be paid their share.
- **Delivery.** Nothing asks the buyer for an address yet.
- **Limits.** A patron can hold any number of works for 30 minutes without paying, so add a limit before setting `BUYING`.
- **Handing over.** An artist can see that a work sold, but not yet who bought it.
- **Rules for artists.** There are no terms of use or privacy page.
- **Samples.** Delete `convex/samples.ts` and `convex/seed.ts` once real work is in.

The 2023 Java version is in the history, up to commit 9683beb.
