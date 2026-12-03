/**
 * Portable Build Script (`npm run build:portable`).
 * 1. Builds static Next.js frontend (`output: 'export'` -> `frontend/out`).
 * 2. Packages `dist-portable/` with `app/`, initialized `./data/forecaster.db` SQLite database,
 *    zero-dependency portable Node SQLite runner (`forecaster-portable.mjs`), and single-click launcher.
 * 3. When Rust/Cargo is installed, also compiles the standalone native Tauri v2 executable
 *    (`--no-bundle`, no MSI/NSIS installer required) and places it directly in `dist-portable/`.
 */

import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const FRONTEND_OUT = path.join(ROOT, "frontend", "out");
const DIST_DIR = path.join(ROOT, "dist-portable");
const DIST_APP = path.join(DIST_DIR, "app");
const DIST_DATA = path.join(DIST_DIR, "data");
const DIST_DB = path.join(DIST_DATA, "forecaster.db");

function run(cmd, cwd = ROOT) {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { cwd, stdio: "inherit" });
}

function hasCargo() {
  try {
    execSync("cargo --version", { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

console.log("=== Forecaster Terminal Portable Build ===");

// Step 1: Static Next.js Export
run("npm --prefix frontend run build");

if (!fs.existsSync(FRONTEND_OUT)) {
  throw new Error(`Expected static export at ${FRONTEND_OUT}`);
}

// Step 2: Assemble portable directory
fs.mkdirSync(DIST_DIR, { recursive: true });
fs.rmSync(DIST_APP, { recursive: true, force: true });
fs.cpSync(FRONTEND_OUT, DIST_APP, { recursive: true });
fs.mkdirSync(DIST_DATA, { recursive: true });

// Initialize portable ./data/forecaster.db (preserves existing data on rebuild!)
const db = new DatabaseSync(DIST_DB);
db.exec(`
  CREATE TABLE IF NOT EXISTS watchlist (
    symbol TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'stocks',
    added_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS notes (
    symbol TEXT PRIMARY KEY,
    content TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS kv_store (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);
db.close();

// Copy portable runner & single-click Windows/Unix launchers
fs.copyFileSync(
  path.join(ROOT, "scripts", "portable-runner.mjs"),
  path.join(DIST_DIR, "forecaster-portable.mjs")
);

fs.writeFileSync(
  path.join(DIST_DIR, "Forecaster-Terminal.cmd"),
  [
    "@echo off",
    "setlocal",
    'cd /d "%~dp0"',
    'if exist "forecaster-terminal.exe" (',
    '  start "" "%~dp0forecaster-terminal.exe"',
    "  exit /b 0",
    ")",
    "start http://127.0.0.1:3000",
    'node "%~dp0forecaster-portable.mjs"',
    "",
  ].join("\r\n"),
  "utf8"
);

fs.writeFileSync(
  path.join(DIST_DIR, "forecaster-terminal.sh"),
  [
    "#!/usr/bin/env bash",
    'DIR="$(cd "$(dirname "$0")" && pwd)"',
    'cd "$DIR"',
    'if [ -x "$DIR/forecaster-terminal" ]; then',
    '  exec "$DIR/forecaster-terminal"',
    "fi",
    'exec node "$DIR/forecaster-portable.mjs"',
    "",
  ].join("\n"),
  "utf8"
);

// Step 3: Native Tauri v2 Portable Binary (when Rust/Cargo toolchain is present)
if (hasCargo()) {
  console.log("\nRust/Cargo detected — compiling native Tauri v2 portable executable...");
  run("npx --prefix frontend tauri build --no-bundle");
  const exeName = process.platform === "win32" ? "forecaster-terminal.exe" : "forecaster-terminal";
  const builtExe = path.join(ROOT, "src-tauri", "target", "release", exeName);
  if (fs.existsSync(builtExe)) {
    fs.copyFileSync(builtExe, path.join(DIST_DIR, exeName));
    console.log(`Copied native portable binary -> ${path.join(DIST_DIR, exeName)}`);
  }
} else {
  console.log(
    "\nNote: Rust/Cargo not detected on host — packaged runnable portable web+SQLite build in dist-portable/."
  );
  console.log(
    "Install Rust + Visual Studio C++ Build Tools and re-run `npm run build:portable` to also emit native Tauri v2 `forecaster-terminal.exe`."
  );
}

console.log("\nPortable build complete!");
console.log(`  Output folder : ${DIST_DIR}`);
console.log(`  Portable DB   : ${DIST_DB}`);
console.log("  Launch now    : npm run start:portable  (or double-click dist-portable/Forecaster-Terminal.cmd)");
