import { api } from "@/lib/server/api";
import { listQueries, QUERY_STATUSES } from "@/lib/server/people";
import { oneOf } from "@/lib/server/schemas";

export const GET = api(["ADMIN"], null, ({ db, query }) => listQueries(db, oneOf(QUERY_STATUSES, query.get("status"))));
