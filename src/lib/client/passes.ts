"use client";

import { passStyle } from "@/lib/qr/style";

export type Pass = { name: string; regNumber: string; token: string };

const INDEX = "nexus_passes";
const imageKey = (regNumber: string) => `qr_${regNumber}`;

export function clearPasses() {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith("qr_") || key === INDEX) localStorage.removeItem(key);
  } catch {
    // Storage is blocked, so there is nothing saved to clear.
  }
}

function savedPasses(): Pass[] {
  try {
    return JSON.parse(localStorage.getItem(INDEX) ?? "[]");
  } catch {
    return [];
  }
}

async function draw(token: string): Promise<string> {
  const { default: QRCodeStyling } = await import("qr-code-styling");
  const png = (await new QRCodeStyling({ ...passStyle(token), type: "canvas" }).getRawData("png")) as Blob | null;
  if (!png) throw new Error("The QR code couldn't be drawn");
  return new Promise((done, failed) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result as string);
    reader.onerror = () => failed(reader.error);
    reader.readAsDataURL(png);
  });
}

/**
 * Returns each pass as an image, drawn on this phone and saved for the offline page.
 * A saved image is reused only while its code is unchanged, and other people's are removed.
 */
export async function passImages(passes: Pass[], event: string): Promise<Record<string, string>> {
  const before = savedPasses();
  const images: Record<string, string> = {};
  for (const pass of passes) {
    const same = before.some((b) => b.regNumber === pass.regNumber && b.token === pass.token);
    images[pass.regNumber] = (same && localStorage.getItem(imageKey(pass.regNumber))) || (await draw(pass.token));
  }
  clearPasses();
  try {
    for (const [regNumber, image] of Object.entries(images)) localStorage.setItem(imageKey(regNumber), image);
    localStorage.setItem(INDEX, JSON.stringify(passes.map(({ name, regNumber, token }) => ({ name, regNumber, token, event }))));
  } catch {
    // Private browsing or full storage: the pass still shows, it just isn't kept for offline use.
  }
  return images;
}
