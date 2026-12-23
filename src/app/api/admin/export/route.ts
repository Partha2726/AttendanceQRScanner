import { api } from "@/lib/server/api";
import { exportCheckIns } from "@/lib/server/reports";

export const GET = api(["ADMIN"], null, async ({ db }) => {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  return new Response(await exportCheckIns(db), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="nexus-attendance-${day}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});
