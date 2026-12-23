import { DOMImplementation, XMLSerializer } from "@xmldom/xmldom";
import * as nodeCanvas from "canvas";
import { QRCodeStyling } from "qr-code-styling/lib/qr-code-styling.common.js";
import { LOGO_COLOR, LOGO_PATH, LOGO_VIEW_BOX } from "./logo";
import { passStyle } from "./style";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Outside a browser the library expects jsdom, but only uses it to build SVG elements.
// This does the same job. Current jsdom versions fail to load on Vercel (ERR_REQUIRE_ESM).
class SvgDom {
  window = {
    document: new DOMImplementation().createDocument(null, ""),
    XMLSerializer,
  };
}

const SVG_NS = "http://www.w3.org/2000/svg";

/** Swaps the logo image the library embeds for the same logo as vector shapes, in the same place. */
function drawLogoAsShape(svg: SVGElement) {
  const image = svg.getElementsByTagName("image")[0];
  if (!image?.parentNode) throw new Error("QR logo is missing");

  const logo = image.ownerDocument.createElementNS(SVG_NS, "svg");
  for (const name of ["x", "y", "width", "height"]) {
    logo.setAttribute(name, (image.getAttribute(name) ?? "").replace("px", ""));
  }
  logo.setAttribute("viewBox", LOGO_VIEW_BOX);

  const path = image.ownerDocument.createElementNS(SVG_NS, "path");
  path.setAttribute("fill", LOGO_COLOR);
  path.setAttribute("fill-rule", "evenodd");
  path.setAttribute("d", LOGO_PATH);

  logo.appendChild(path);
  image.parentNode.replaceChild(logo, image);
}

export function createPassQr(token: string) {
  if (!UUID_V4.test(token)) throw new Error("Invalid QR token");

  const qr = new QRCodeStyling({
    ...passStyle(token),
    jsdom: SvgDom as never, // typed as the whole of jsdom
    nodeCanvas,
  });
  qr.applyExtension(drawLogoAsShape);
  return qr;
}

/** Renders a participant's pass as a PNG for email. Server only. */
export async function renderPassPng(token: string): Promise<Buffer> {
  const png = await createPassQr(token).getRawData("png");
  if (!Buffer.isBuffer(png)) throw new Error("QR rendering produced no image");
  return png;
}
