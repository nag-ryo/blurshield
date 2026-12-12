import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";

const rootDir = path.resolve(import.meta.dirname, "..");
const extDir = path.join(rootDir, "extension");
const distDir = path.join(rootDir, "dist");
const manifest = JSON.parse(fs.readFileSync(path.join(extDir, "manifest.json"), "utf8"));
const version = manifest.version;

function copyDirClean(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name === ".DS_Store" || entry.name === "__MACOSX") continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirClean(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function zipDir(sourceDir, outZip) {
  if (fs.existsSync(outZip)) {
    fs.unlinkSync(outZip);
  }
  execFileSync("zip", ["-r", outZip, ".", "-x", "*.DS_Store", "-x", "__MACOSX/*"], {
    cwd: sourceDir,
    stdio: "inherit"
  });
}

fs.mkdirSync(distDir, { recursive: true });
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "blurshield-stores-"));

try {
  // 1. Microsoft Edge Add-ons package (MV3 without update_url)
  const edgeDir = path.join(tmpRoot, "edge");
  copyDirClean(extDir, edgeDir);
  const edgeManifest = JSON.parse(JSON.stringify(manifest));
  delete edgeManifest.update_url;
  fs.writeFileSync(
    path.join(edgeDir, "manifest.json"),
    `${JSON.stringify(edgeManifest, null, 2)}\n`
  );
  const edgeZip = path.join(distDir, `blurshield-edge-v${version}.zip`);
  zipDir(edgeDir, edgeZip);
  console.log(`Packaged Edge ZIP: ${edgeZip}`);

  // 2. Firefox Add-ons (AMO) package (MV3 event page + gecko settings + data_collection_permissions)
  const firefoxDir = path.join(tmpRoot, "firefox");
  copyDirClean(extDir, firefoxDir);
  const firefoxManifest = JSON.parse(JSON.stringify(manifest));
  delete firefoxManifest.update_url;
  firefoxManifest.background = {
    scripts: ["background.js"]
  };
  firefoxManifest.browser_specific_settings = {
    gecko: {
      id: "blurshield@otiumlabs.dev",
      strict_min_version: "142.0",
      data_collection_permissions: {
        required: ["none"]
      }
    }
  };
  fs.writeFileSync(
    path.join(firefoxDir, "manifest.json"),
    `${JSON.stringify(firefoxManifest, null, 2)}\n`
  );
  const firefoxZip = path.join(distDir, `blurshield-firefox-v${version}.zip`);
  zipDir(firefoxDir, firefoxZip);
  console.log(`Packaged Firefox ZIP: ${firefoxZip}`);
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}
