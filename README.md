# Art

An online gallery where artists show and sell their work. Every work is one of a kind.

It runs on Node, with [TanStack Start](https://tanstack.com/start) for the pages and [Convex](https://docs.convex.dev) for the data, pictures and rules.

## Run it

You need Node 22.12 or later.

```bash
npm install
npm run dev:backend   # leave this running; choose "run locally" to skip making an account
npm run seed          # in another terminal: hangs ten sample artworks
npm run dev           # http://localhost:3000
```

`npm test` checks the gallery's rules, and `npm run typecheck` checks the types.

## How it fits together

- `convex/schema.ts`: artists, artworks and orders.
- `convex/artworks.ts`, `convex/artists.ts`: what the public pages can read. Drafts never leave the backend.
- `convex/orders.ts`: holding an artwork while someone pays, marking it sold, and putting it back when they don't pay.
- `convex/samples.ts`, `convex/seed.ts`: invented artists and drawn-in-code pictures. Delete both once real work is in.
- `src/routes`: one file for each page. Pages arrive with their data already in them, then stay live.

A Convex function runs as one transaction, so an artwork can't be sold to two people. That covers what the 2023 version planned separate services and Kafka messages for.

## Not built yet

- **Artist sign-in and uploads.** Until then, artworks go in through the seed file or the Convex dashboard.
- **Taking payment.** Nothing public can call `convex/orders.ts` yet. Checkout needs a payment account; it then calls `orders.hold`, and the provider's confirmation calls `orders.markPaid`.
- **Picture resizing.** Pictures are shown as uploaded.

The 2023 Java version is in the history, up to commit 9683beb.
