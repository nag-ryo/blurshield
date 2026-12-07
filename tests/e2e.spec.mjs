import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { test, expect } from "@playwright/test";

const rootDir = path.resolve(import.meta.dirname, "..");
const siteDir = path.join(rootDir, "site");
const extDir = path.join(rootDir, "extension");

function startSiteServer() {
  const mime = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8"
  };
  const server = http.createServer((req, res) => {
    const reqPath = (req.url || "/").split("?")[0];
    const rel = reqPath === "/" ? "index.html" : reqPath.replace(/^\/+/, "");
    const filePath = path.join(siteDir, rel);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { "Content-Type": mime[ext] || "application/octet-stream" });
    fs.createReadStream(filePath).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      resolve({ server, port: server.address().port });
    });
  });
}

let serverObj;

test.beforeAll(async () => {
  serverObj = await startSiteServer();
});

test.afterAll(async () => {
  serverObj?.server?.close();
});

test("companion site desktop & mobile interactive demo and privacy page", async ({ browser }) => {
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 390, height: 844 }
  ]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto(`http://127.0.0.1:${serverObj.port}/`, { waitUntil: "networkidle" });
    await expect(page.locator("h1")).toContainText("Never leak emails");

    const cwsUrl = "https://chromewebstore.google.com/detail/opjdkghnnojpfmnnpajhmhafpppojfef";
    const polarCheckoutUrl =
      "https://buy.polar.sh/polar_cl_2pDoYAhgrHAgdAIJGlh1pZjkSzHGXphdV5PxI2INvJx";
    await expect(page.locator("#hero-cws-cta")).toHaveAttribute("href", cwsUrl);
    await expect(page.locator("#hero-cws-cta")).toHaveAttribute("target", "_blank");
    await expect(page.locator("#pricing-cws-cta")).toHaveAttribute("href", cwsUrl);
    await expect(page.locator("#pricing-cws-cta")).toHaveAttribute("target", "_blank");
    await expect(page.locator("#btn-pro-cta")).toHaveAttribute("href", polarCheckoutUrl);
    await expect(page.locator("#btn-pro-cta")).toHaveAttribute("target", "_blank");
    await expect(page.locator("#waitlist-pro-cta")).toHaveAttribute("href", polarCheckoutUrl);
    await expect(page.locator("#waitlist-pro-cta")).toHaveAttribute("target", "_blank");

    // Test Auto-Blur Leaks
    await page.click("#demo-auto-blur");
    const maskedCount = await page.locator("#mock-dashboard .bs-sensitive-mask").count();
    expect(maskedCount).toBeGreaterThanOrEqual(7);
    await expect(page.locator("#demo-status")).toContainText("Masked");

    // Test Unblur All restores cleanly
    await page.click("#demo-unblur-btn");
    expect(await page.locator("#mock-dashboard .bs-blurred").count()).toBe(0);

    // Test Pick Mode click-to-blur
    await page.click("#demo-pick-btn");
    await page.locator("#mock-dashboard .demo-pickable").first().click();
    expect(await page.locator("#mock-dashboard .bs-manual-blur").count()).toBe(1);

    // Test Privacy page loads cleanly
    await page.goto(`http://127.0.0.1:${serverObj.port}/privacy.html`, { waitUntil: "networkidle" });
    await expect(page.locator("h1")).toContainText("BlurShield Privacy Policy");

    expect(errors).toEqual([]);
    await context.close();
  }
});

test("extension content script masks, picks, panic-toggles, and unblurs cleanly", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.setContent(`<!doctype html><html><body>
    <main id="app">
      <div id="revenue">$92,400.00</div>
      <div id="email">founder@example.com</div>
      <code id="key">sk-proj-1234567890abcdef123456</code>
      <p id="safe">Public documentation text</p>
    </main>
  </body></html>`);

  await page.addStyleTag({ path: path.join(extDir, "content.css") });
  await page.addScriptTag({ path: path.join(extDir, "lib", "detector.js") });
  await page.addScriptTag({ path: path.join(extDir, "content.js") });

  const scan = await page.evaluate(() => window.__blurShieldApi.scanSensitiveData());
  expect(scan.total).toBe(3);

  const autoRes = await page.evaluate(() => window.__blurShieldApi.applyAutoBlur());
  expect(autoRes.applied).toBe(3);
  expect(await page.locator(".bs-sensitive-mask").count()).toBe(3);

  // Pick mode on #safe
  await page.evaluate(() => window.__blurShieldApi.setPickMode(true));
  await expect(page.locator("#blurshield-hud")).toBeVisible();
  await page.click("#safe");
  expect(await page.locator("#safe.bs-manual-blur").count()).toBe(1);

  // Panic reveal toggle
  const panicRes = await page.evaluate(() => window.__blurShieldApi.togglePanic());
  expect(panicRes.panicRevealed).toBe(true);
  expect(await page.locator("html.bs-panic-revealed").count()).toBe(1);

  // Unblur all cleans DOM completely
  const unblurRes = await page.evaluate(() => window.__blurShieldApi.unblurAll());
  expect(unblurRes.blurredCount).toBe(0);
  expect(await page.locator(".bs-sensitive-mask").count()).toBe(0);
  expect(await page.locator("#revenue").textContent()).toBe("$92,400.00");

  expect(errors).toEqual([]);
});
