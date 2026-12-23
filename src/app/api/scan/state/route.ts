import { api } from "@/lib/server/api";
import { activeRound } from "@/lib/server/checkin";

export const GET = api(["ADMIN", "OC"], null, async ({ db }) => ({ round: await activeRound(db) }));
