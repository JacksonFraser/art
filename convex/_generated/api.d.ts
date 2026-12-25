/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as access from "../access.js";
import type * as account from "../account.js";
import type * as artists from "../artists.js";
import type * as artworks from "../artworks.js";
import type * as auctions from "../auctions.js";
import type * as auth from "../auth.js";
import type * as cards from "../cards.js";
import type * as collection from "../collection.js";
import type * as crons from "../crons.js";
import type * as emails from "../emails.js";
import type * as http from "../http.js";
import type * as letters from "../letters.js";
import type * as model from "../model.js";
import type * as moderation from "../moderation.js";
import type * as orders from "../orders.js";
import type * as payments from "../payments.js";
import type * as payouts from "../payouts.js";
import type * as sales from "../sales.js";
import type * as samples from "../samples.js";
import type * as seed from "../seed.js";
import type * as stripe from "../stripe.js";
import type * as studio from "../studio.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  access: typeof access;
  account: typeof account;
  artists: typeof artists;
  artworks: typeof artworks;
  auctions: typeof auctions;
  auth: typeof auth;
  cards: typeof cards;
  collection: typeof collection;
  crons: typeof crons;
  emails: typeof emails;
  http: typeof http;
  letters: typeof letters;
  model: typeof model;
  moderation: typeof moderation;
  orders: typeof orders;
  payments: typeof payments;
  payouts: typeof payouts;
  sales: typeof sales;
  samples: typeof samples;
  seed: typeof seed;
  stripe: typeof stripe;
  studio: typeof studio;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  auth: import("@convex-dev/auth/_generated/component.js").ComponentApi<"auth">;
  resend: import("@convex-dev/resend/_generated/component.js").ComponentApi<"resend">;
  authGoogle: import("@convex-dev/auth/components/google/_generated/component.js").ComponentApi<"authGoogle">;
};
