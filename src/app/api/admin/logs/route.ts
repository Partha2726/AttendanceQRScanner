import { api } from "@/lib/server/api";
import { listLogs } from "@/lib/server/reports";
import { pageNumber, uuidOrNothing } from "@/lib/server/schemas";

export const GET = api(["ADMIN"], null, ({ db, query }) =>
  listLogs(db, { q: query.get("q") ?? "", roundId: uuidOrNothing(query.get("round")), page: pageNumber(query.get("page")) }));
