/** Local fixture server only. Set PLACEDON_DEMO_MODE and PLACEDON_ASK_AS_OF to true. */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
const url = new URL("/app", process.env.TEST_ORIGIN ?? "http://127.0.0.1:3348");
assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_EXECUTABLE });
const page = await browser.newPage({ viewport: { width: 1440, height: 940 }, reducedMotion: "reduce" });
page.setDefaultTimeout(12000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const dates = ["12 March 2022", "10 May 2024"];
const button = (name) => page.getByRole("button", { name });
const links = button(/Source 1, Section 96/);
const input = page.getByRole("combobox", { name: "Your question" });

async function verify(index, mobile = false) {
  const panel = mobile ? page.getByRole("dialog") : page.getByRole("complementary", { name: "Source" });
  await panel.getByText(dates[index], { exact: true }).first().waitFor();
  assert.ok(!(await panel.innerText()).includes(dates[1 - index]));
  console.log("Verified source date", dates[index], mobile ? "mobile" : "desktop");
}
try {
  await page.goto(url.href);
  await page.getByText(/Demo · recorded examples/).first().waitFor();
  for (const [i, date] of ["2022-03-12", "2024-05-10"].entries()) {
    await button(/^As of /).click();
    await page.locator("#composer-as-of").fill(date);
    await page.keyboard.press("Escape");
    await input.fill("What is the time limit for holding an annual general meeting?");
    await button(/^Send$/).click();
    await page.getByRole("heading", { name: "Sources", exact: true }).nth(i).waitFor();
  }
  await links.last().click();
  await verify(1);
  await links.first().click();
  await verify(0);
  if (process.env.TEST_ARTIFACTS) {
    await mkdir(process.env.TEST_ARTIFACTS, {recursive:true});
    await page.screenshot({path: process.env.TEST_ARTIFACTS + "/citation-turns.png"});
  }
  await page.reload();
  await links.last().click();
  await verify(1);
  await button(/^Close source$/).click();
  const trace = page.locator(".answer-path").first();
  await trace.locator(":scope > summary").click();
  const evidence = trace.locator("ol > li").nth(3);
  await evidence.locator("summary").click();
  await evidence.getByRole("button", { name: "Open Section 96" }).click();
  await verify(0);
  await button(/^Close source$/).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await links.first().click();
  await verify(0, true);
  await page.keyboard.press("Escape");
  await links.last().click();
  await verify(1, true);
  assert.deepEqual(errors, []);
} catch (error) {
  console.error((await page.locator("body").innerText()).slice(-650));
  throw error;
} finally {
  await browser.close();
}
