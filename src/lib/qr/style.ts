import type { Options } from "qr-code-styling";
import { LOGO_DATA_URL } from "./logo";

const NAVY = "#001220";
const OCEAN = "#0077b6";

/** The pass design fixed by PRD section 4. Shared by the server (email) and the browser (dashboard). */
export function passStyle(token: string): Partial<Options> {
  return {
    width: 600,
    height: 600,
    margin: 10,
    data: token,
    image: LOGO_DATA_URL,
    qrOptions: { errorCorrectionLevel: "H" },
    imageOptions: { hideBackgroundDots: true, imageSize: 0.25, margin: 5 },
    dotsOptions: {
      type: "rounded",
      gradient: {
        type: "linear",
        rotation: 0.785,
        colorStops: [
          { offset: 0, color: NAVY },
          { offset: 1, color: OCEAN },
        ],
      },
    },
    cornersSquareOptions: { type: "extra-rounded", color: NAVY },
    cornersDotOptions: { type: "square", color: NAVY },
  };
}
