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
import type * as auth from "../auth.js";
import type * as collection from "../collection.js";
import type * as model from "../model.js";
import type * as moderation from "../moderation.js";
import type * as orders from "../orders.js";
import type * as samples from "../samples.js";
import type * as seed from "../seed.js";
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
  auth: typeof auth;
  collection: typeof collection;
  model: typeof model;
  moderation: typeof moderation;
  orders: typeof orders;
  samples: typeof samples;
  seed: typeof seed;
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
  authGoogle: import("@convex-dev/auth/components/google/_generated/component.js").ComponentApi<"authGoogle">;
};
