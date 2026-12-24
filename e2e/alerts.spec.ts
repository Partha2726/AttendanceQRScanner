import { chromium, expect, test } from "@playwright/test";
import { addPerson, emptyDatabase, PEOPLE, signIn, sql } from "./helpers";

test("an announcement arrives as an alert, and turning alerts off stops them", async ({ browser }, info) => {
  test.setTimeout(240_000); // Google can take over 30 seconds to register a brand-new browser
  test.skip(process.env.E2E_STUDENTS === "false" || !process.env.VAPID_PRIVATE_KEY);
  await emptyDatabase();
  await addPerson("Student One", "24STU0001", PEOPLE.student);
  // Alerts don't work in Chrome's temporary profiles, so this one gets a real profile of its own.
  const phone = await chromium.launchPersistentContext(info.outputPath("profile"), { channel: "chrome", baseURL: info.project.use.baseURL, permissions: ["notifications"] });
  const laptop = await browser.newContext();
  await Promise.all([signIn(phone, "student"), signIn(laptop, "admin")]);
  const page = await phone.newPage();
  await page.goto("/student");
  await page.getByRole("button", { name: "Turn on alerts" }).click();
  await expect(page.getByText("Alerts are on.")).toBeVisible({ timeout: 90_000 });
  expect(await sql("select count(*)::int n from push_subscriptions where email = $1", [PEOPLE.student])).toEqual([{ n: 1 }]);

  const origin = info.project.use.baseURL!;
  expect((await laptop.request.post("/api/admin/announcements", { headers: { origin }, data: { message: "Lunch is at 1 PM." } })).ok()).toBe(true);
  const shown = () => page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => n.body));
  await expect.poll(shown, { timeout: 30_000 }).toContain("Lunch is at 1 PM.");

  // A new event makes the server forget every device. The next visit has to put this one back.
  await sql("delete from push_subscriptions");
  await page.reload();
  await expect(page.getByText("Alerts are on.")).toBeVisible();
  expect(await sql("select count(*)::int n from push_subscriptions where email = $1", [PEOPLE.student])).toEqual([{ n: 1 }]);

  await page.getByRole("button", { name: "Turn off alerts" }).click();
  await expect(page.getByRole("button", { name: "Turn on alerts" })).toBeVisible();
  expect(await sql("select count(*)::int n from push_subscriptions")).toEqual([{ n: 0 }]);

  // Signing out has to stop alerts too, because the phone may be shared.
  await page.getByRole("button", { name: "Turn on alerts" }).click();
  await expect(page.getByText("Alerts are on.")).toBeVisible({ timeout: 90_000 });
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect(await page.evaluate(async () => (await (await navigator.serviceWorker.ready).pushManager.getSubscription()) === null)).toBe(true);
  await Promise.all([phone.close(), laptop.close()]);
});
