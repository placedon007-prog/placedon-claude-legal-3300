import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
const origin = "http://127.0.0.1:" + (process.env.TEST_PORT || "3546");
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH});
try {
  for (const width of [360, 720, 1440]) {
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
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement.className), "skip-case");
    if (width <= 750) {
      await page.click(".toggle");
      await page.click("nav summary");
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      assert.equal(await page.getAttribute(".toggle","aria-expanded"),"false");
    }
    await page.click(".see-demo");
    await page.click("summary:has-text('Prepare a client note')");
    assert.match(await page.inputValue("#client-note"), /15 July/);
    await page.fill("#client-note","Custom note for June 15");
    await page.selectOption("#language","hi");
    assert.match(await page.inputValue("#client-note"), /15 जुलाई/);
    await page.fill("#client-note","ग्राहक");
    await page.selectOption("#language","en");
    assert.equal(await page.inputValue("#client-note"),"Custom note for June 15");
    await page.selectOption("#accepted", "");
    assert.equal(await page.innerText("#new-date"), "Unknown");
    assert.match(await page.inputValue("#client-note"), /acceptance record/);
    await page.selectOption("#accepted","1");
    assert.equal(await page.innerText("#impact"),"No delay");
    await page.selectOption("#accepted","15");
    assert.equal(await page.inputValue("#client-note"),"Custom note for June 15");
    await page.selectOption("#accepted","30");
    assert.match(await page.inputValue("#client-note"), /29 more days/);
    await page.click('.case-index a[href="#results"]');
    await page.waitForSelector('.case-index a[href="#results"][aria-current="location"]');
    assert.ok(await page.locator("#results").evaluate(el => el.getBoundingClientRect().top >= 54));
    await page.click('.case-index a[href="#knowledge"]');
    await page.click('[data-source="india-code"]');
    await page.waitForSelector("#originDetail[open]");
    await page.keyboard.press("Escape");
    await page.click('.case-index a[href="#work"]');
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
      if (path.includes("integrations")) {
        for (const id of ["word", "outlook", "docs", "meetings"]) {
          await page.click('.app-guide a[href="#' + id + '"]');
          assert.equal(await page.evaluate(() => document.activeElement.id), id);
        }
      }
      assert.equal(response.status(),200);
      assert.equal(response.headers()["x-content-type-options"],"nosniff");
      await fits();
    }
    await page.goto(origin + "/dashboard/product.html#comparison");
    await page.selectOption("#term","60");
    assert.equal(await page.locator("#comparison tr.flag").count(),2);
    await fits();
    await page.click('#comparison a[href="#drafting"]');
    await page.selectOption("#supplier","Akash");
    assert.match(await page.inputValue("#letter"), /Akash 60 days/);
    assert.match(await page.innerText("#difference"), /matches/);
    await page.fill("#letter","Edited letter");
    await page.selectOption("#supplier","Veda");
    assert.match(await page.innerText("#difference"), /30 days shorter/);
    assert.match(await page.textContent("#drafting blockquote"), /Veda · Clause 4/);
    await page.selectOption("#supplier","Akash");
    assert.equal(await page.inputValue("#letter"),"Edited letter");
    const download = page.waitForEvent("download");
    await page.click("#save");
    assert.equal((await download).suggestedFilename(),"Akash-sample-email.txt");
    await fits();
    assert.deepEqual(errors,[]);
    console.log(width, "passed");
    await page.close();
  }
} finally { await browser.close(); }
