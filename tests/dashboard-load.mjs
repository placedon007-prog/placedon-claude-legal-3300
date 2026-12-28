// Local production build only. No live forms or remote redirects.
import assert from "node:assert/strict";
import { requestSchema, storeRequest } from "../src/lib/intake.ts";
const port = Number(process.env.TEST_PORT || 3546);
const paths = ["/", "/dashboard/product.html", "/dashboard/integrations.html",
  "/login", "/waitlist?intent=pilot", "/dashboard/decision.css",
  "/dashboard/briefing.js", "/dashboard/knowledge.html"];
for (const [workers,count] of [[4,400],[20,2000],[50,4000],[80,3200],[4,400]]) {
  let next = 0;
  const times = [];
  await Promise.all(Array.from({ length: workers }, async () => {
    while (next < count) {
      const path = paths[next++ % paths.length];
      const start = performance.now();
      const response = await fetch("http://127.0.0.1:" + port + path,
        {redirect:"error",signal:AbortSignal.timeout(8000)});
      assert.equal(response.status,200,path);
      assert.ok((await response.arrayBuffer()).byteLength >= 100,path);
      times.push(performance.now()-start);
    }
  }));
  times.sort((a,b) => a-b);
  console.log({workers,completed:times.length,p95ms:Math.ceil(times[Math.ceil(.95*count)-1])});
}
const ids = new Set();
async function mockSink(url, options) {
  const requestId = JSON.parse(options.body).requestId;
  assert.equal(options.headers["Idempotency-Key"],requestId);
  const duplicate = ids.has(requestId);
  ids.add(requestId);
  return Response.json({stored:true,requestId,duplicate});
}
for (let i=0;i<10000;i++) {
  const payload = requestSchema.parse({intent:"pilot",requestId:crypto.randomUUID(),
    website:"", requestConsent:true, noticeVersion:"sample", consentVersion:"sample",
    workflow:"क".repeat(1200),email:"sample@example.org"});
  const submit = () => storeRequest({...payload,receivedAt:new Date().toISOString()},
    "https://example.invalid",mockSink);
  assert.equal((await submit()).duplicate,false);
  if (i%10 === 0) assert.equal((await submit()).duplicate,true);
}
assert.equal(ids.size,10000);
console.log("10,000 synthetic requests and 1,000 repeated IDs passed against a mock sink");
