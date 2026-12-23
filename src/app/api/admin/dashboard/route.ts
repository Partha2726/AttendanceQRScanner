import { api } from "@/lib/server/api";
import { dashboard } from "@/lib/server/reports";

export const GET = api(["ADMIN"], null, ({ db }) => dashboard(db));
