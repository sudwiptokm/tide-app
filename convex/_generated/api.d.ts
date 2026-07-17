/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as activity from "../activity.js";
import type * as contributions from "../contributions.js";
import type * as expenses from "../expenses.js";
import type * as feedback from "../feedback.js";
import type * as history from "../history.js";
import type * as lib_closeout from "../lib/closeout.js";
import type * as lib_ledger from "../lib/ledger.js";
import type * as lib_money from "../lib/money.js";
import type * as lib_pushMessages from "../lib/pushMessages.js";
import type * as notifications from "../notifications.js";
import type * as payouts from "../payouts.js";
import type * as push from "../push.js";
import type * as seed from "../seed.js";
import type * as trips from "../trips.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  activity: typeof activity;
  contributions: typeof contributions;
  expenses: typeof expenses;
  feedback: typeof feedback;
  history: typeof history;
  "lib/closeout": typeof lib_closeout;
  "lib/ledger": typeof lib_ledger;
  "lib/money": typeof lib_money;
  "lib/pushMessages": typeof lib_pushMessages;
  notifications: typeof notifications;
  payouts: typeof payouts;
  push: typeof push;
  seed: typeof seed;
  trips: typeof trips;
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

export declare const components: {};
