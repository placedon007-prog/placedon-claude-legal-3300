import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
const origin = "http://127.0.0.1:" + (process.env.TEST_PORT || "3546");
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH});
try {
  for (const width of [360, 1440]) {
    const page = await browser.newPage({viewport:{width,height:900}, reducedMotion:"reduce"});
    page.setDefaultTimeout(5000);
    const errors = [], requests = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => {
      const request = route.request();
      if (request.url() === "https://api.web3forms.com/submit" || request.url() === origin + "/api/waitlist") {
        const data = request.postDataJSON();
        requests.push(data.request_id ?? data.requestId);
        return route.fulfill({status: requests.length === 1 ? 502 : 200,
          json: {success:true, stored:true, requestId:data.requestId}});
      }
      if (request.method() !== "GET" || !request.url().startsWith(origin + "/")) return route.abort();
      return route.continue();
    });
    const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),page.url());
    await page.goto(origin);
    await page.click(".see-demo");
    await page.selectOption("#accepted", "");
    assert.equal(await page.innerText("#new-date"), "Unknown");
    await page.selectOption("#accepted","30");
    assert.equal(await page.innerText("#new-date"), "30 July");
    await page.selectOption("#practice","0,1,5");
    assert.equal(await page.locator(".matters > a:visible").count(),3);
    await fits();
    await page.click("#estimate a");
    await page.waitForSelector("#workflow");
    assert.match(await page.inputValue("#workflow"), /invoice/);
    await page.waitForLoadState("networkidle");
    await page.fill("#workflow","Example draft");
    await page.fill("#email","test@example.org");
    await page.check("#requestConsent");
    await page.click(".pilot-switch button");
    await page.waitForSelector("#workflow",{state:"detached"});
    assert.match(page.url(),/intent=waitlist/);
    await page.goBack();
    assert.equal(await page.inputValue("#workflow"),"Example draft");
    assert.equal(await page.isChecked("#requestConsent"),false);
    await page.check("#requestConsent");
    await page.fill("#workflow","    ");
    await page.click(".auth-submit");
    await page.waitForSelector("#workflow[aria-invalid=true]");
    assert.equal(requests.length,0);
    await page.fill("#workflow","Test review");
    await page.click(".auth-submit");
    await page.waitForSelector(".form-feedback");
    await page.click(".auth-submit");
    await page.waitForSelector(".pilot-reference");
    assert.ok(requests[0] && requests[0] === requests[1]);
    await fits();
    for (const path of ["/dashboard/login.html","/dashboard/request-pilot.html","/dashboard/integrations.html","/dashboard/security.html"]) {
      const response = await page.goto(origin+path);
      assert.equal(response.status(),200);
      assert.equal(response.headers()["x-content-type-options"],"nosniff");
      await fits();
    }
    assert.deepEqual(errors,[]);
    console.log(width, "passed");
    await page.close();
  }
} finally { await browser.close(); }
