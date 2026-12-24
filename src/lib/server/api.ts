import { z } from "zod";
import { type Db, getDb } from "./db";
import { type Role, resolveRole, studentDashboardOn } from "./roles";
import { sessionEmail } from "./session";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type Context<T> = {
  db: Db;
  email: string;
  role: Role;
  body: T;
  query: URLSearchParams;
  params: Record<string, string>;
  request: Request;
};

const fail = (status: number, message: string) =>
  Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Every endpoint goes through here: who is calling, whether they may, and whether the
 * input makes sense are all settled before the handler runs.
 */
export function api<S extends z.ZodType = z.ZodUndefined>(
  roles: Role[],
  schema: S | null,
  handler: (ctx: Context<z.output<S>>) => Promise<unknown>,
) {
  return async (request: Request, route?: { params: Promise<Record<string, string>> }) => {
    try {
      if (request.method !== "GET" && !sameSite(request)) return fail(403, "This request came from another site.");

      const email = await sessionEmail();
      if (!email) return fail(401, "Please sign in again.");
      const db = getDb();
      const role = await resolveRole(db, email);
      if (!role || !roles.includes(role)) return fail(403, "Your account can't do this.");
      if (role === "STUDENT" && !studentDashboardOn()) return fail(403, "Dashboard is currently disabled for this event.");

      let body = undefined as z.output<S>;
      if (schema) {
        const parsed = schema.safeParse(await request.json().catch(() => undefined));
        if (!parsed.success) return fail(400, parsed.error.issues[0]?.message ?? "Something in the form isn't right.");
        body = parsed.data;
      }

      const result = await handler({
        db, email, role, body, request,
        query: new URL(request.url).searchParams,
        params: (await route?.params) ?? {},
      });
      return result instanceof Response ? result : Response.json(result ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      if (error instanceof ApiError) return fail(error.status, error.message);
      console.error(new URL(request.url).pathname, error);
      return fail(500, "Something went wrong on our side. Nothing was changed that we know of; please try again.");
    }
  };
}

function sameSite(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return request.headers.get("sec-fetch-site") === "same-origin";
  return URL.canParse(origin) && new URL(origin).host === request.headers.get("host");
}

const uuid = z.uuid();
export function idParam(params: Record<string, string>) {
  if (!uuid.safeParse(params.id).success) throw new ApiError(404, "We couldn't find that.");
  return params.id;
}
