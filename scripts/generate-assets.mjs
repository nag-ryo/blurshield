import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { chromium } from "@playwright/test";

const rootDir = path.resolve(import.meta.dirname, "..");
const iconsDir = path.join(rootDir, "extension", "icons");
const storeDir = path.join(rootDir, "store-assets");
const siteDir = path.join(rootDir, "site");

fs.mkdirSync(iconsDir, { recursive: true });
fs.mkdirSync(storeDir, { recursive: true });

function iconHtml(size) {
  return `<!doctype html>
<html>
<body style="margin:0;padding:0;background:transparent;overflow:hidden;">
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 128 128">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="100%" stop-color="#4f46e5"/>
    </linearGradient>
    <filter id="b" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="4.5"/>
    </filter>
  </defs>
  <rect width="128" height="128" rx="28" fill="#0b1120"/>
  <path d="M64 16 L104 32 V62 C104 88 86 106 64 114 C42 106 24 88 24 62 V32 Z" fill="url(#g)" opacity="0.95"/>
  <rect x="38" y="48" width="52" height="11" rx="5" fill="#ffffff" filter="url(#b)"/>
  <rect x="42" y="66" width="44" height="11" rx="5" fill="#e0f2fe" opacity="0.88" filter="url(#b)"/>
  <path d="M64 16 L104 32 V62 C104 88 86 106 64 114 C42 106 24 88 24 62 V32 Z" fill="none" stroke="#bae6fd" stroke-opacity="0.45" stroke-width="3"/>
</svg>
</body>
</html>`;
}

const promoHtml = `<!doctype html>
<html>
<body style="margin:0;padding:0;width:440px;height:280px;background:radial-gradient(circle at 20% 20%, #172554, #070d1a);color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;display:flex;flex-direction:column;justify-content:center;padding:28px;box-sizing:border-box;">
  <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;">
    <div style="width:36px;height:36px;border-radius:10px;background:linear-gradient(135deg,#38bdf8,#4f46e5);"></div>
    <span style="font-size:24px;font-weight:800;letter-spacing:-0.02em;">BlurShield</span>
  </div>
  <div style="font-size:20px;font-weight:700;line-height:1.25;margin-bottom:12px;">
    Hide Emails, Balances &amp; API Keys Before You Share Screen
  </div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;">
    <span style="background:rgba(56,189,248,0.16);border:1px solid rgba(56,189,248,0.4);color:#7dd3fc;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:600;">1-Click Auto-Blur</span>
    <span style="background:rgba(52,211,153,0.16);border:1px solid rgba(52,211,153,0.4);color:#6ee7b7;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:600;">100% Local</span>
  </div>
</body>
</html>`;

function startStaticServer(dir) {
  const mime = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8"
  };
  const server = http.createServer((req, res) => {
    const reqPath = (req.url || "/").split("?")[0];
    const rel = reqPath === "/" ? "index.html" : reqPath.replace(/^\/+/, "");
    const filePath = path.join(dir, rel);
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
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

const browser = await chromium.launch();
const { server, port } = await startStaticServer(siteDir);

try {
  // 1. Render PNG extension icons
  for (const size of [16, 32, 48, 128]) {
    const page = await browser.newPage({
      viewport: { width: size, height: size },
      deviceScaleFactor: 1
    });
    await page.setContent(iconHtml(size));
    await page.screenshot({
      path: path.join(iconsDir, `icon-${size}.png`),
      omitBackground: true
    });
    await page.close();
  }

  // 1b. Render 300x300 Microsoft Edge Add-ons logo
  const edgeLogoPage = await browser.newPage({
    viewport: { width: 300, height: 300 },
    deviceScaleFactor: 1
  });
  await edgeLogoPage.setContent(iconHtml(300));
  await edgeLogoPage.screenshot({
    path: path.join(storeDir, "edge-logo-300x300.png"),
    omitBackground: true
  });
  await edgeLogoPage.close();

  // 2. Render CWS 1280x800 screenshots from live demo page
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1
  });
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "networkidle" });
  await page.screenshot({
    path: path.join(storeDir, "screenshot-1-hero.png")
  });

  await page.locator("#demo-auto-blur").scrollIntoViewIfNeeded();
  await page.click("#demo-auto-blur");
  await page.waitForTimeout(250);
  await page.screenshot({
    path: path.join(storeDir, "screenshot-2-autodetect.png")
  });
  await page.close();

  // 3. Render 440x280 promo tile
  const promoPage = await browser.newPage({
    viewport: { width: 440, height: 280 },
    deviceScaleFactor: 1
  });
  await promoPage.setContent(promoHtml);
  await promoPage.screenshot({
    path: path.join(storeDir, "promo-tile-440x280.png")
  });
  await promoPage.close();
} finally {
  server.close();
  await browser.close();
}
