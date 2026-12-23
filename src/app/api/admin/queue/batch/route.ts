import { renderPassPng } from "@/lib/qr/render-server";
import { api, ApiError } from "@/lib/server/api";
import { emailMode, getMailer } from "@/lib/server/email";
import { queueStatus, runBatch } from "@/lib/server/queue";

export const maxDuration = 120;

export const POST = api(["ADMIN"], null, async ({ db }) => {
  if (emailMode() === "NOT_SET_UP") throw new ApiError(409, "Email isn't set up yet. Add the Gmail address and App Password in the site's settings.");
  if (!(await queueStatus(db)).eventName) throw new ApiError(409, "Add the event name first, so the email says what the pass is for.");
  const mailer = getMailer();
  try {
    return await runBatch(db, { mailer, render: renderPassPng });
  } finally {
    mailer.close();
  }
});
