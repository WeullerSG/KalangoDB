/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auth from "../auth.js";
import type * as exports from "../exports.js";
import type * as http from "../http.js";
import type * as model_especies from "../model/especies.js";
import type * as model_limits from "../model/limits.js";
import type * as model_observations_mutation from "../model/observations/mutation.js";
import type * as model_observations_query from "../model/observations/query.js";
import type * as model_runs_actions from "../model/runs/actions.js";
import type * as model_runs_mutation from "../model/runs/mutation.js";
import type * as model_runs_query from "../model/runs/query.js";
import type * as model_validate from "../model/validate.js";
import type * as observations from "../observations.js";
import type * as runs from "../runs.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  exports: typeof exports;
  http: typeof http;
  "model/especies": typeof model_especies;
  "model/limits": typeof model_limits;
  "model/observations/mutation": typeof model_observations_mutation;
  "model/observations/query": typeof model_observations_query;
  "model/runs/actions": typeof model_runs_actions;
  "model/runs/mutation": typeof model_runs_mutation;
  "model/runs/query": typeof model_runs_query;
  "model/validate": typeof model_validate;
  observations: typeof observations;
  runs: typeof runs;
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
