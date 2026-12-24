import { api } from "@/lib/server/api";
import { searchPeople } from "@/lib/server/checkin";

export const GET = api(["ADMIN", "OC"], null, async ({ db, query }) => ({ people: await searchPeople(db, query.get("q") ?? "") }));
