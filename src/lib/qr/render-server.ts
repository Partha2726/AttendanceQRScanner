import * as nodeCanvas from "canvas";
import { JSDOM } from "jsdom";
import { QRCodeStyling } from "qr-code-styling/lib/qr-code-styling.common.js";
import { passStyle } from "./style";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Renders a participant's pass as a PNG for email. Server only. */
export async function renderPassPng(token: string): Promise<Buffer> {
  if (!UUID_V4.test(token)) throw new Error("Invalid QR token");

  // Outside a browser the library needs both of these passed in.
  const qr = new QRCodeStyling({ ...passStyle(token), jsdom: JSDOM, nodeCanvas });
  const png = await qr.getRawData("png");
  if (!Buffer.isBuffer(png)) throw new Error("QR rendering produced no image");
  return png;
}
