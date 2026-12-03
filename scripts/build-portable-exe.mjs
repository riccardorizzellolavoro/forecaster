/**
 * Standalone Portable Windows `.exe` Build Script (`npm run build:portable-exe`).
 * 1. Builds static Next.js frontend (`output: 'export'` -> `frontend/out`).
 * 2. Compiles the standalone native Tauri v2 release binary (zero installer, frontend embedded inside `.exe`).
 * 3. Outputs `./dist-portable/ForecasterTerminal.exe` ready to copy to any folder or USB drive.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const FRONTEND_OUT = path.join(ROOT, "frontend", "out");
const DIST_DIR = path.join(ROOT, "dist-portable");

// Ensure user-local Cargo bin directory is on PATH even in shells started before rustup
const cargoBin = path.join(os.homedir(), ".cargo", "bin");
const env = {
  ...process.env,
  PATH: `${cargoBin}${path.delimiter}${process.env.PATH || ""}`,
};

function run(cmd, cwd = ROOT) {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { cwd, stdio: "inherit", env });
}

console.log("=== Building Standalone Portable ForecasterTerminal.exe (Tauri v2) ===");

// 1. Export static Next.js frontend (embedded into the Tauri .exe via frontendDist)
run("npm --prefix frontend run build");
if (!fs.existsSync(FRONTEND_OUT)) {
  throw new Error(`Expected static export at ${FRONTEND_OUT}`);
}

// 2. Compile Tauri v2 release binary without MSI/NSIS installer
run("npx --prefix frontend tauri build --no-bundle");

const exeName = process.platform === "win32" ? "ForecasterTerminal.exe" : "ForecasterTerminal";
const builtExe = path.join(ROOT, "src-tauri", "target", "release", exeName);
if (!fs.existsSync(builtExe)) {
  throw new Error(`Expected compiled binary at ${builtExe}`);
}

// 3. Stage standalone portable folder (ForecasterTerminal.exe + WebView2Loader.dll on Windows)
fs.mkdirSync(DIST_DIR, { recursive: true });
const outExe = path.join(DIST_DIR, exeName);
fs.copyFileSync(builtExe, outExe);

const webview2Dll = path.join(ROOT, "src-tauri", "target", "release", "WebView2Loader.dll");
if (fs.existsSync(webview2Dll)) {
  fs.copyFileSync(webview2Dll, path.join(DIST_DIR, "WebView2Loader.dll"));
}

const sizeMb = (fs.statSync(outExe).size / (1024 * 1024)).toFixed(2);
console.log("\n========================================================");
console.log("Portable build succeeded!");
console.log(`  Executable : ${outExe} (${sizeMb} MB)`);
console.log("  Portable DB: Auto-created at <exe_dir>/data/forecaster.db on first launch");
console.log("  Filings Dir: Auto-created at <exe_dir>/data/filings/");
console.log("  WebView2   : Auto-created at <exe_dir>/data/webview2/ (zero %APPDATA% usage)");
console.log("========================================================");
