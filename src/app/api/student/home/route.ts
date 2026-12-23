import { api } from "@/lib/server/api";
import { myQuestions, studentHome } from "@/lib/server/people";
import { pushReady } from "@/lib/server/push";

export const GET = api(["STUDENT"], null, async ({ db, email }) => ({
  ...(await studentHome(db, email)),
  questions: await myQuestions(db, email),
  pushKey: pushReady() ? process.env.VAPID_PUBLIC_KEY : null,
}));
