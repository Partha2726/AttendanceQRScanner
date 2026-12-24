import { type BrowserContext, chromium, expect, type Page, test } from "@playwright/test";
import Papa from "papaparse";
import { addPerson, cameraVideo, checkScreen, emptyDatabase, signIn, sql, startRound } from "./helpers";

const outcome = (page: Page, result: string) => page.locator(`[data-outcome="${result}"]`);

test.describe.serial("an event from start to finish", () => {
  let context: BrowserContext;
  let page: Page;
  test.beforeAll(async ({ browser }) => {
    await emptyDatabase();
    context = await browser.newContext({ viewport: { width: 1366, height: 800 }, acceptDownloads: true });
    await signIn(context, "admin");
    page = await context.newPage();
  });
  test.afterAll(() => context.close());

  const MESSY = [
    " Full Name , Reg. No ,E-mail ID,Phone",
    "  Asha   Rao ,24bce0001,ASHA@example.com ,1",
    "\"Khan, Imran\", 24BCE 0002,imran@example.com,2",
    "Team One,24bce0003,team@example.com,3",
    "Team Two,24bce0004,Team@Example.com,4",
    "Bad Email,24bce0005,not-an-email,5",
    "Asha Again,24BCE0001,other@example.com,6",
    ",24bce0006,noname@example.com,7",
    "",
    "Zoë =1+1,24bce0007,zoe@example.com,8",
  ].join("\r\n");

  test("a messy CSV is previewed, then imported with the right counts", async () => {
    await page.goto("/admin/participants");
    await checkScreen(page, "participants-empty");
    await page.getByLabel("CSV file").setInputFiles({ name: "people.csv", mimeType: "text/csv", buffer: Buffer.from(MESSY) });
    await expect(page.getByText("5 new participants")).toBeVisible();
    await expect(page.getByText("3 rows can't be used")).toBeVisible();
    await expect(page.getByText("1 email address used by more than one person")).toBeVisible();
    await checkScreen(page, "import-preview");
    await page.getByRole("button", { name: "Add 5 participants" }).click();
    await expect(page.getByText("5 participants added. 3 rows skipped.")).toBeVisible();
    const people = await sql("select name, reg_number, email, email_status from participants order by reg_number");
    expect(people.map((p) => `${p.name}|${p.reg_number}|${p.email}|${p.email_status}`)).toEqual([
      "Asha Rao|24BCE0001|asha@example.com|PENDING", "Khan, Imran|24BCE0002|imran@example.com|PENDING", "Team One|24BCE0003|team@example.com|PENDING",
      "Team Two|24BCE0004|team@example.com|PENDING", "Zoë =1+1|24BCE0007|zoe@example.com|PENDING",
    ]);
  });

  test("importing the same file again changes nobody", async () => {
    await page.getByRole("button", { name: "Import CSV" }).click();
    await page.getByLabel("CSV file").setInputFiles({ name: "people.csv", mimeType: "text/csv", buffer: Buffer.from(MESSY) });
    await expect(page.getByText("5 already on the list")).toBeVisible();
    await expect(page.getByRole("button", { name: "Add 0 participants" })).toBeDisabled();
    await page.getByRole("button", { name: "Close" }).click();
  });

  test("the queue sends everyone a pass", async () => {
    test.setTimeout(120_000);
    await page.goto("/admin/queue");
    await expect(page.getByText("Test mode is on")).toBeVisible();
    await expect(page.getByRole("button", { name: "Flush Queue" })).toBeDisabled();
    await page.getByLabel("Event name").fill("Hack Night");
    await page.getByLabel("Date, time and place (optional)").fill("Sat 10 Jan, 9 AM, MG Auditorium");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.getByRole("button", { name: "Flush Queue" }).click();
    await expect(page.getByText("5 people will be emailed a pass")).toBeVisible();
    await page.getByRole("button", { name: "Queue and send" }).click();
    await expect(page.getByText("Keep this tab open")).toBeVisible();
    await page.getByRole("link", { name: "Rounds" }).click(); // sending carries on from another page
    await expect.poll(async () => (await sql<{ n: number }>("select count(*)::int n from participants where email_status = 'SENT'"))[0].n, { timeout: 90_000 }).toBe(5);
    await page.getByRole("link", { name: /^Queue/ }).click();
    await expect(page.getByText("The queue is empty")).toBeVisible({ timeout: 20_000 });
    await checkScreen(page, "queue");
    await page.getByRole("button", { name: "Pause sending" }).click();
    await expect(page.getByRole("button", { name: "Resume sending" })).toBeVisible();
  });

  test("a round is added and started", async () => {
    await page.goto("/admin/rounds");
    for (const [name, time] of [["Entry", "09:00"], ["Lunch", "13:00"]]) {
      await page.getByLabel("Name").fill(name);
      await page.getByLabel("Approximate time (optional)").fill(time);
      await page.getByRole("button", { name: "Add round" }).click();
      await expect(page.getByText(`around ${name === "Entry" ? "9:00 am" : "1:00 pm"}`)).toBeVisible();
    }
    await page.getByRole("button", { name: "Start round: Entry" }).click();
    await expect(page.getByText("Active now")).toBeVisible();
    await page.getByRole("button", { name: "Start round: Lunch" }).click();
    await expect(page.getByText("Entry will stop")).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();
    await checkScreen(page, "rounds");
  });

  test("manual search, a lost reply, no internet and walk-ins", async ({ browser }) => {
    const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await signIn(phone, "oc");
    const oc = await phone.newPage();
    await oc.goto("/scan");
    await expect(oc.getByText("Entry", { exact: true })).toBeVisible();
    await checkScreen(oc, "scan-start");
    await oc.getByRole("button", { name: "Manual Search" }).click();
    await oc.getByLabel("Registration number, name or email").fill("24bce");
    await expect(oc.getByRole("button", { name: /^Mark/ })).toHaveCount(5);
    await checkScreen(oc, "scan-search");

    // The check-in is saved but its reply never arrives, so the phone must not go green.
    await oc.route("**/api/scan/check-in", async (route) => { await route.fetch(); await route.abort(); }, { times: 1 });
    await oc.getByRole("button", { name: "Mark present: Asha Rao" }).click();
    await expect(outcome(oc, "NOT_SAVED")).toContainText("Not saved, scan again");
    await checkScreen(oc, "scan-not-saved");
    await oc.getByRole("button", { name: "Scan next" }).click();
    await expect(oc.getByText(/In at \d/)).toBeVisible(); // the list then shows what was really saved
    expect((await sql<{ n: number }>("select count(*)::int n from attendance_logs"))[0].n).toBe(1);

    await phone.setOffline(true);
    await oc.getByRole("button", { name: "Mark present: Khan, Imran" }).click();
    await expect(outcome(oc, "NOT_SAVED")).toBeVisible();
    await phone.setOffline(false);
    await oc.getByRole("button", { name: "Scan next" }).click();
    await oc.getByRole("button", { name: "Mark present: Khan, Imran" }).click();
    await expect(outcome(oc, "CHECKED_IN")).toContainText("Khan, Imran");
    await checkScreen(oc, "scan-green");
    await expect(outcome(oc, "CHECKED_IN")).toBeHidden(); // closes by itself

    await oc.getByRole("button", { name: "Spot Registration" }).click();
    await oc.getByLabel("Name", { exact: true }).fill("Wendy Walkin");
    await oc.getByLabel("Registration number", { exact: true }).fill("24bce0099");
    await oc.getByLabel("Email", { exact: true }).fill("wendy@example.com");
    await checkScreen(oc, "scan-walk-in");
    await oc.getByRole("button", { name: "Register and check in" }).click();
    await expect(outcome(oc, "CHECKED_IN")).toContainText("Wendy Walkin");
    await expect(outcome(oc, "CHECKED_IN")).toBeHidden();
    expect(await sql("select email_status, is_walk_in from participants where reg_number = '24BCE0099'")).toEqual([{ email_status: "QUEUED", is_walk_in: true }]);

    await oc.getByRole("button", { name: "Spot Registration" }).click();
    await oc.getByLabel("Name", { exact: true }).fill("Team");
    await oc.getByLabel("Registration number", { exact: true }).fill("24bce0003");
    await oc.getByLabel("Email", { exact: true }).fill("x@example.com");
    await oc.getByRole("button", { name: "Register and check in" }).click();
    await expect(oc.getByText("is already registered")).toBeVisible();
    await oc.getByRole("button", { name: "Mark present", exact: true }).click();
    await expect(outcome(oc, "CHECKED_IN")).toContainText("Team One");
    await phone.close();
  });

  test("the dashboard, the logs and the export agree", async () => {
    const [{ n }] = await sql<{ n: number }>("select count(*)::int n from attendance_logs");
    expect(n).toBe(4);
    await page.goto("/admin");
    await expect(page.locator("dl > div", { hasText: "Total Checked-In" })).toContainText("4");
    await expect(page.locator("dl > div", { hasText: "Total Registered" })).toContainText("6");
    await expect(page.locator("dl > div", { hasText: "Pending Emails" })).toContainText("1");
    await checkScreen(page, "dashboard");
    await page.goto("/admin/logs");
    await expect(page.getByRole("heading", { name: "4 check-ins" })).toBeVisible();
    await checkScreen(page, "logs");
    const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Export CSV" }).click()]);
    const text = (await (await file.createReadStream()).toArray()).join("");
    const rows = Papa.parse<Record<string, string>>(text.replace(/^\uFEFF/, ""), { header: true, skipEmptyLines: true }).data;
    expect(rows).toHaveLength(4);
    expect(Object.values(rows[0]).join("|")).toMatch(/24BCE000/);
  });

  test("the dashboard updates by itself", async () => {
    await page.goto("/admin");
    const card = page.locator("dl > div", { hasText: "Total Checked-In" });
    await expect(card).toContainText("4");
    await sql("select check_in(null, (select id from participants where reg_number = '24BCE0007'), 'e2e.oc@example.com', 'MANUAL', gen_random_uuid())");
    await expect(card).toContainText("5", { timeout: 6_000 });
  });

  test("the remaining admin screens work and pass the accessibility checks", async () => {
    await page.goto("/admin/participants");
    await expect(page.getByRole("heading", { name: "6 participants" })).toBeVisible();
    await checkScreen(page, "participants");
    await page.getByRole("button", { name: "Edit Asha Rao" }).click();
    await page.getByLabel("Email", { exact: true }).fill("asha.new@example.com");
    await expect(page.getByText("already went to the old address")).toBeVisible();
    await checkScreen(page, "participant-edit");
    const old = await sql("select qr_token from participants where reg_number = '24BCE0001'");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("old pass no longer works")).toBeVisible();
    expect(await sql("select qr_token from participants where reg_number = '24BCE0001'")).not.toEqual(old);
    await page.goto("/admin/team");
    await page.getByLabel("Google account email").fill("e2e.new@example.com");
    await page.getByRole("button", { name: "Add to team" }).click();
    await expect(page.getByText("can now sign in as an OC")).toBeVisible();
    await checkScreen(page, "team");
    for (const [path, name] of [["/admin", "dashboard"], ["/admin/participants", "participants"], ["/admin/queue", "queue"], ["/admin/rounds", "rounds"], ["/admin/queries", "queries"], ["/admin/logs", "logs"], ["/admin/team", "team"]]) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await expect(page.getByRole("navigation", { name: "Admin" }).locator('[aria-current="page"]')).toBeInViewport({ ratio: 1 });
      await checkScreen(page, `${name}-phone`);
    }
    await page.setViewportSize({ width: 1366, height: 800 });
    await page.goto("/admin/queries");
    await page.waitForLoadState("networkidle");
    await checkScreen(page, "queries");
  });

  test("Clear Progress removes check-ins but not emails, and Start a new event empties the rest", async () => {
    const sends = () => sql("select count(*)::int n from email_sends");
    const before = await sends();
    await page.goto("/admin");
    await page.getByRole("button", { name: "Clear Progress / Reset Logs" }).click();
    await expect(page.getByRole("button", { name: "Remove check-ins" })).toBeDisabled();
    await checkScreen(page, "reset");
    await page.getByLabel("Type RESET to confirm").fill("RESET");
    await page.getByRole("button", { name: "Remove check-ins" }).click();
    await expect(page.getByText("5 check-ins removed.")).toBeVisible();
    await page.getByRole("button", { name: "Done" }).click();
    expect(await sql("select count(*)::int n from attendance_logs")).toEqual([{ n: 0 }]);
    expect(await sql("select count(*)::int n from participants where email_status = 'SENT'")).toEqual([{ n: 4 }]);
    expect(await sends()).toEqual(before);

    await page.getByRole("button", { name: "Clear Progress / Reset Logs" }).click();
    await page.getByRole("radio", { name: /Start a new event/ }).check();
    await page.getByLabel("Type RESET to confirm").fill("RESET");
    await page.getByRole("button", { name: "Remove everything" }).click();
    await expect(page.getByText("6 participants and 0 check-ins removed")).toBeVisible();
    expect(await sql("select (select count(*) from participants)::int p, (select count(*) from rounds)::int r")).toEqual([{ p: 0, r: 0 }]);
    expect(await sends()).toEqual(before);
  });
});

test.describe.serial("scanning with a camera", () => {
  const phone = async (video: string, who: "oc" | "oc2", { basicDecoder = false } = {}) => {
    const browser = await chromium.launch({ channel: "chrome", args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${video}`] });
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, baseURL: test.info().project.use.baseURL, permissions: ["camera"] });
    await signIn(context, who);
    const page = await context.newPage();
    // iPhones don't have the built-in decoder, so the library uses its own slower one there.
    if (basicDecoder) await page.addInitScript(() => { delete (window as unknown as Record<string, unknown>).BarcodeDetector; });
    await page.goto("/scan");
    return { browser, page };
  };

  test("a pass goes green, holding it up isn't a duplicate, and showing it again is red with the time", async () => {
    await emptyDatabase();
    const video = test.info().outputPath("one.y4m");
    const person = await addPerson("Cam Era", "24CAM0001");
    await cameraVideo(video, [{ seconds: 2 }, { token: person.token, seconds: 5 }, { seconds: 4 }]);

    const { browser, page } = await phone(video, "oc");
    await page.getByRole("button", { name: "Start scanning" }).click();
    await expect(outcome(page, "NO_ACTIVE_ROUND")).toBeVisible({ timeout: 20_000 });
    await startRound("Entry");
    await page.getByRole("button", { name: "Scan next" }).click();
    await expect(outcome(page, "CHECKED_IN")).toContainText("Cam Era", { timeout: 20_000 });
    await expect(outcome(page, "CHECKED_IN")).toBeHidden();
    await page.waitForTimeout(1500);
    await expect(outcome(page, "ALREADY")).toBeHidden();
    await checkScreen(page, "scan-camera");
    await expect(outcome(page, "ALREADY")).toContainText(/At \d+:\d+ [ap]m by e2e\.oc@example\.com/i, { timeout: 20_000 });
    await checkScreen(page, "scan-red");
    await browser.close();
  });

  for (const [shape, w, h] of [["portrait", 480, 640], ["wide", 1280, 720]] as const) {
    test(`a small pass scans without the built-in decoder (${shape} camera)`, async () => {
      await emptyDatabase();
      await startRound("Entry");
      const video = test.info().outputPath("small.y4m");
      const person = await addPerson("Small Pass", "24CAM0004");
      await cameraVideo(video, [{ token: person.token, seconds: 3 }], { w, h, size: 190 });
      const { browser, page } = await phone(video, "oc", { basicDecoder: true });
      await page.getByRole("button", { name: "Start scanning" }).click();
      await expect(outcome(page, "CHECKED_IN")).toContainText("Small Pass", { timeout: 20_000 });
      const [video1, box] = await Promise.all([page.locator("#viewfinder video").boundingBox(), page.locator("main").boundingBox()]);
      expect(video1!.width + 1).toBeGreaterThanOrEqual(box!.width); // the picture still fills the screen
      expect(video1!.height + 1).toBeGreaterThanOrEqual(box!.height);
      await browser.close();
    });
  }

  test("a scan whose reply was lost is green on the next try, not a false duplicate", async () => {
    await emptyDatabase();
    const round = await startRound("Entry");
    const video = test.info().outputPath("lost.y4m");
    const person = await addPerson("Lost Reply", "24CAM0003");
    await cameraVideo(video, [{ token: person.token, seconds: 4 }]);
    const { browser, page } = await phone(video, "oc");
    await page.route("**/api/scan/check-in", async (route) => { await route.fetch(); await route.abort(); }, { times: 1 });
    await page.getByRole("button", { name: "Start scanning" }).click();
    await expect(outcome(page, "NOT_SAVED")).toBeVisible({ timeout: 20_000 });
    await page.getByRole("button", { name: "Scan next" }).click();
    await expect(outcome(page, "CHECKED_IN")).toContainText("Lost Reply", { timeout: 20_000 });
    expect(await sql("select count(*)::int n from attendance_logs where round_id = $1", [round])).toEqual([{ n: 1 }]);
    await browser.close();
  });

  test("two phones scanning one pass at the same time give one green and one red", async () => {
    await emptyDatabase();
    await startRound("Entry");
    const video = test.info().outputPath("two.y4m");
    const person = await addPerson("Double Scan", "24CAM0002");
    await cameraVideo(video, [{ token: person.token, seconds: 4 }]);
    const [a, b] = await Promise.all([phone(video, "oc"), phone(video, "oc2")]);
    // Hold both requests until both phones have scanned, so they truly race.
    let release: () => void;
    const both = new Promise<void>((r) => { release = r; });
    let waiting = 0;
    for (const { page } of [a, b]) await page.route("**/api/scan/check-in", async (route) => { if (++waiting === 2) release(); await both; await route.continue(); });
    await Promise.all([a, b].map(({ page }) => page.getByRole("button", { name: "Start scanning" }).click()));
    const results = await Promise.all([a, b].map(async ({ page }) => { const o = page.locator("[data-outcome]"); await o.waitFor({ timeout: 20_000 }); return o.getAttribute("data-outcome"); }));
    expect(results.sort()).toEqual(["ALREADY", "CHECKED_IN"]);
    await Promise.all([a.browser.close(), b.browser.close()]);
  });

  test("a code that belongs to nobody is refused", async () => {
    await emptyDatabase();
    await startRound("Entry");
    const video = test.info().outputPath("bad.y4m");
    await cameraVideo(video, [{ token: crypto.randomUUID(), seconds: 4 }]);
    const { browser, page } = await phone(video, "oc");
    await page.getByRole("button", { name: "Start scanning" }).click();
    await expect(outcome(page, "UNKNOWN")).toContainText("Not a valid pass", { timeout: 20_000 });
    await browser.close();
  });
});
