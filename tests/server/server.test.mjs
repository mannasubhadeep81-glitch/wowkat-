import test, { after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";

let child;
let baseUrl;

after(() => child?.kill("SIGTERM"));

async function freePort() {
  const probe = createServer();
  await new Promise((resolve, reject) => probe.once("error", reject).listen(0, "127.0.0.1", resolve));
  const { port } = probe.address();
  await new Promise(resolve => probe.close(resolve));
  return port;
}

async function waitForServer(url) {
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error("WOWKAT test server did not become ready");
}

test("WOWKAT HTTP server serves storefront and dashboard routes", async () => {
  const port = await freePort();
  baseUrl = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, ["scripts/serve.mjs"], {
    cwd: process.cwd(),
    env: { ...process.env, HOST: "127.0.0.1", PORT: String(port) },
    stdio: "ignore"
  });
  await waitForServer(baseUrl);

  for (const route of ["/", "/customer-dashboard", "/seller-dashboard"]) {
    const response = await fetch(baseUrl + route);
    assert.equal(response.status, 200, route);
    assert.ok((response.headers.get("content-type") || "").includes("text/html"));
    assert.match(await response.text(), /WOWKAT/);
  }
});

test("WOWKAT HTTP server serves local assets with correct content types", async () => {
  const response = await fetch(baseUrl + "/styles.css");
  assert.equal(response.status, 200);
  assert.ok((response.headers.get("content-type") || "").includes("text/css"));
});

test("WOWKAT HTTP server rejects unsupported methods", async () => {
  const response = await fetch(baseUrl + "/", { method: "POST" });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("allow"), "GET, HEAD");
});

test("WOWKAT HTTP server blocks encoded path traversal", async () => {
  const response = await fetch(baseUrl + "/%2e%2e%2fpackage.json");
  assert.ok([403, 404].includes(response.status));
});
