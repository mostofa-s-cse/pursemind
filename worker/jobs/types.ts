import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import type { JobRow } from "../queue";

export type HandlerContext = {
  job: JobRow;
  userId: string;
  /** Aborted on timeout, shutdown or a lost lease: long handlers should stop work when this fires. */
  signal: AbortSignal;
  /**
   * Service-role client. Almost no handler needs it (they act as the user through requireUser()); it exists for the
   * few operations no user session can do, such as deleting an auth user. Never use it to read or write user data
   * without filtering by ctx.userId.
   */
  admin: SupabaseClient;
};

/**
 * A job type is a payload schema, a result schema, a timeout and a function. Payloads and results are validated
 * with zod at the boundary, so a malformed job fails permanently instead of crashing a handler midway.
 */
export type Handler<P = unknown, R = unknown> = {
  payload: z.ZodType<P>;
  result: z.ZodType<R>;
  timeoutMs: number;
  run: (ctx: HandlerContext, payload: P) => Promise<R>;
};

/** Registry-side view of a handler: payload types are erased here, but each handler is fully typed where it is defined. */
export type AnyHandler = {
  payload: z.ZodType;
  result: z.ZodType;
  timeoutMs: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  run: (ctx: HandlerContext, payload: any) => Promise<unknown>;
};

export const defineHandler = <P, R>(h: Handler<P, R>): AnyHandler => h as unknown as AnyHandler;
