import { createCanvas, loadImage } from "canvas";
import jsQR from "jsqr";
import { describe, expect, it } from "vitest";
import { createPassQr, renderPassPng } from "./render-server";
import { LOGO_PATH } from "./logo";
import { passStyle } from "./style";

const TOKEN_A = "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d";
const TOKEN_B = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";

async function decode(png: Buffer, size = 600) {
  const canvas = createCanvas(size, size);
  const context = canvas.getContext("2d");
  context.drawImage(await loadImage(png), 0, 0, size, size);
  const { data } = context.getImageData(0, 0, size, size);
  return jsQR(new Uint8ClampedArray(data), size, size)?.data;
}

describe("renderPassPng", () => {
  it("makes a 600 x 600 PNG", async () => {
    const image = await loadImage(await renderPassPng(TOKEN_A));
    expect([image.width, image.height]).toEqual([600, 600]);
  });

  it("encodes exactly the token", async () => {
    expect(await decode(await renderPassPng(TOKEN_A))).toBe(TOKEN_A);
  });

  it("still scans when shown small", async () => {
    expect(await decode(await renderPassPng(TOKEN_A), 200)).toBe(TOKEN_A);
  });

  it("keeps tokens separate when passes render at the same time", async () => {
    const [a, b] = await Promise.all([renderPassPng(TOKEN_A), renderPassPng(TOKEN_B)]);
    expect([await decode(a), await decode(b)]).toEqual([TOKEN_A, TOKEN_B]);
  });

  it("draws the navy logo in the centre", async () => {
    const canvas = createCanvas(600, 600);
    const context = canvas.getContext("2d");
    context.drawImage(await loadImage(await renderPassPng(TOKEN_A)), 0, 0);
    const { data } = context.getImageData(240, 240, 120, 120);
    let navy = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] === 0x0a && data[i + 1] === 0x2c && data[i + 2] === 0x52) navy++;
    }
    expect(navy / (120 * 120)).toBeGreaterThan(0.4);
  });

  // Linux canvas silently drops embedded images, so on Vercel the logo vanished. macOS shows them.
  it("draws the logo as a shape, not an embedded image", async () => {
    const svg = String(await createPassQr(TOKEN_A).getRawData("svg"));
    expect(svg).not.toContain("<image");
    expect(svg).toContain(LOGO_PATH);
  });

  it.each(["", "not-a-uuid", "9b1deb4d-3b7d-1bad-9bdd-2b0d7b3dcb6d", `${TOKEN_A} `])(
    "refuses %j, which is not a UUID v4",
    async (token) => {
      await expect(renderPassPng(token)).rejects.toThrow("Invalid QR token");
    },
  );
});

describe("passStyle", () => {
  it("matches the PRD", () => {
    expect(passStyle(TOKEN_A)).toMatchObject({
      width: 600,
      height: 600,
      margin: 10,
      data: TOKEN_A,
      qrOptions: { errorCorrectionLevel: "H" },
      imageOptions: { hideBackgroundDots: true, imageSize: 0.25, margin: 5 },
      dotsOptions: {
        type: "rounded",
        gradient: {
          type: "linear",
          rotation: 0.785,
          colorStops: [
            { offset: 0, color: "#001220" },
            { offset: 1, color: "#0077b6" },
          ],
        },
      },
      cornersSquareOptions: { type: "extra-rounded", color: "#001220" },
      cornersDotOptions: { type: "square", color: "#001220" },
    });
  });
});
