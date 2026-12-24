import { z } from "zod";
import { api } from "@/lib/server/api";
import { forgetDevice, isPushEndpoint, saveDevice } from "@/lib/server/push";

const endpoint = z.string().max(1000).refine(isPushEndpoint, "This browser's alerts aren't supported.");
const Device = z.object({ endpoint, keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }) });

export const POST = api(["STUDENT"], Device, ({ db, body, email }) => saveDevice(db, email, body));
export const DELETE = api(["STUDENT"], z.object({ endpoint }), ({ db, body, email }) => forgetDevice(db, email, body.endpoint));
