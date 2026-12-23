import { z } from "zod";
import { MAX_ROWS } from "@/lib/csv/participants";
import { api } from "@/lib/server/api";
import { EMAIL_STATUSES, existingRegNumbers, importParticipants, listParticipants } from "@/lib/server/participants";
import { oneOf, pageNumber, person } from "@/lib/server/schemas";

export const GET = api(["ADMIN"], null, ({ db, query }) =>
  listParticipants(db, { q: query.get("q") ?? "", status: oneOf(EMAIL_STATUSES, query.get("status")), page: pageNumber(query.get("page")) }));

const Body = z.object({ people: z.array(person).min(1, "There's nobody to import.").max(MAX_ROWS, "Please import up to 5,000 people at a time."), preview: z.boolean() });

export const POST = api(["ADMIN"], Body, async ({ db, body }) =>
  body.preview ? { existing: await existingRegNumbers(db, body.people.map((p) => p.regNumber)) } : importParticipants(db, body.people));
