import { connection } from "next/server";
import { renderPassPng } from "@/lib/qr/render-server";

// Temporary: proves passes can be generated on Vercel. Remove in Phase 1.
// The token is the PRD's sample and belongs to nobody.
const SAMPLE_TOKEN = "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d";

export async function GET() {
  await connection(); // generate per request, not during the build
  const png = await renderPassPng(SAMPLE_TOKEN);
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "no-store" },
  });
}
