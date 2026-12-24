import { expect, type Page, test } from "@playwright/test";
import { createCanvas, loadImage } from "canvas";
import jsQR from "jsqr";
import { addPerson, checkScreen, emptyDatabase, PEOPLE, signIn, sql, startRound } from "./helpers";

const on = process.env.E2E_STUDENTS !== "false";
const PHONE = { width: 390, height: 844 };

/** Reads the QR code out of a picture of the page. Like a camera, it gets a few slightly different looks at it. */
async function readPass(page: Page) {
  const image = await loadImage(await page.locator('img[alt^="QR pass for"]').first().screenshot());
  for (const size of [image.width, 400, 280, 500]) {
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0, size, size);
    const found = jsQR(new Uint8ClampedArray(ctx.getImageData(0, 0, size, size).data), size, size);
    if (found) return found.data;
  }
}

test.beforeEach(emptyDatabase);

test.describe("student dashboard on", () => {
  test.skip(!on);

  test("shows every pass for the address, works offline, and is wiped at sign-out", async ({ browser }) => {
    const context = await browser.newContext({ viewport: PHONE });
    const first = await addPerson("Student One", "24STU0001", PEOPLE.student);
    await addPerson("Student Two", "24STU0002", PEOPLE.student);
    await addPerson("Someone Else", "24STU0003");
    await signIn(context, "student");
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.getByRole("region", { name: /^Pass for/ })).toHaveCount(2);
    await expect(page.getByText("Someone Else")).toHaveCount(0);
    await expect(page.locator('img[alt^="QR pass for"]')).toHaveCount(2);
    expect(await readPass(page)).toBe(first.token);
    await checkScreen(page, "student");
    expect(await page.evaluate(() => localStorage.getItem("qr_24STU0001")?.slice(0, 22))).toBe("data:image/png;base64,");

    await page.evaluate(() => navigator.serviceWorker.ready);
    await context.setOffline(true);
    await page.goto("/student");
    await expect(page.getByText("You're offline, but your saved pass still works.")).toBeVisible();
    expect(await readPass(page)).toBe(first.token);
    await checkScreen(page, "student-offline");
    await context.setOffline(false); // the page notices and reconnects by itself
    await expect(page.locator('img[alt^="QR pass for"]')).toHaveCount(2);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await checkScreen(page, "login");
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("qr_") || k === "nexus_passes"))).toEqual([]);
    expect((await context.request.get("/api/student/home")).status()).toBe(401);
    await context.close();
  });

  test("a question gets a reply, and check-ins and announcements appear", async ({ browser }) => {
    const person = await addPerson("Student One", "24STU0001", PEOPLE.student);
    const [phone, laptop] = await Promise.all([browser.newContext({ viewport: PHONE }), browser.newContext()]);
    await Promise.all([signIn(phone, "student"), signIn(laptop, "admin")]);
    const [student, admin] = await Promise.all([phone.newPage(), laptop.newPage()]);
    await student.goto("/student");
    await student.getByLabel("What is it about?").selectOption("LOGISTICS");
    await student.getByLabel("Your question").fill("Where do I park? <b>hi</b>");
    await student.getByRole("button", { name: "Send question" }).click();
    await expect(student.getByText("Sent. We'll reply here.")).toBeVisible();

    await admin.goto("/admin/queries");
    await admin.getByRole("button", { name: "Reply to Student One" }).click();
    await admin.getByLabel("Reply").fill("Gate 3.");
    await checkScreen(admin, "queries-reply");
    await admin.getByRole("button", { name: "Save reply" }).click();
    await expect(admin.getByText("Reply from")).toBeVisible();
    await admin.getByLabel("Message").fill("Lunch is at 1 PM.");
    await admin.getByRole("button", { name: "Send to everyone" }).click();
    await expect(admin.getByText("Announcement sent.")).toBeVisible();

    await startRound("Entry");
    await sql("select check_in($1, null, 'e2e.oc@example.com', 'SCAN', gen_random_uuid())", [person.token]);
    await student.reload();
    await expect(student.getByText("Gate 3.")).toBeVisible();
    await expect(student.getByText("Lunch is at 1 PM.")).toBeVisible();
    await expect(student.getByText(/Checked in to Entry at/)).toBeVisible();
    await expect(student.getByText("Where do I park? <b>hi</b>")).toBeVisible();
    await checkScreen(student, "student-full");
    await Promise.all([phone.close(), laptop.close()]);
  });
});

test("an address nobody registered is told which address it used", async ({ context, page }) => {
  await signIn(context, "stranger");
  await page.goto("/");
  await expect(page.getByText(PEOPLE.stranger)).toBeVisible();
  await checkScreen(page, "no-access");
});

test("with the dashboard off, students see that and the data stays closed", async ({ context, page }) => {
  test.skip(on, "Run with E2E_STUDENTS=false");
  await addPerson("Student One", "24STU0001", PEOPLE.student);
  await signIn(context, "student");
  await page.goto("/");
  await expect(page.getByText("Dashboard is currently disabled for this event")).toBeVisible();
  await checkScreen(page, "student-off");
  expect((await context.request.get("/api/student/home")).status()).toBe(403);
});
