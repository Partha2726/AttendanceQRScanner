import { z } from "zod";
import { api, ApiError } from "@/lib/server/api";
import { listTeam, removeFromTeam, setTeamRole } from "@/lib/server/people";
import { fixedAdmins } from "@/lib/server/roles";
import { email as emailField } from "@/lib/server/schemas";

export const GET = api(["ADMIN"], null, async ({ db, email }) => ({ team: await listTeam(db), you: email }));

const Add = z.object({ email: emailField, role: z.enum(["ADMIN", "OC"]) });
const Remove = z.object({ email: emailField });

function checkChangeable(target: string, you: string) {
  if (fixedAdmins().includes(target)) throw new ApiError(409, "This admin is set in the site's settings, so they can't be changed here.");
  if (target === you) throw new ApiError(409, "You can't change your own access. Ask another admin.");
}

export const POST = api(["ADMIN"], Add, async ({ db, body, email }) => {
  checkChangeable(body.email, email);
  await setTeamRole(db, body.email, body.role, email);
});

export const DELETE = api(["ADMIN"], Remove, async ({ db, body, email }) => {
  checkChangeable(body.email, email);
  if (!(await removeFromTeam(db, body.email))) throw new ApiError(404, "They're no longer on the team.");
});
