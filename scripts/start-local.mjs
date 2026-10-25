import "dotenv/config";
import { spawn } from "node:child_process";
import { mkdirSync, openSync, closeSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);
if (!process.env.DATABASE_URL)
  throw new Error("Missing .env. Run npm.cmd run setup:local first.");
const appUrl = new URL(process.env.APP_URL || "http://localhost:3100");
const databaseUrl = new URL(process.env.DATABASE_URL);
if (
  appUrl.protocol !== "http:" ||
  !["localhost", "127.0.0.1"].includes(appUrl.hostname)
)
  throw new Error("This launcher is for local HTTP development only.");
mkdirSync(resolve(root, ".local"), { recursive: true });

function launch(name, args) {
  const out = openSync(resolve(root, `.local/${name}.log`), "a");
  const err = openSync(resolve(root, `.local/${name}.error.log`), "a");
  try {
    const child = spawn(process.execPath, args, {
      cwd: root,
      detached: true,
      windowsHide: true,
      stdio: ["ignore", out, err],
      env: process.env,
    });
    child.on("error", (error) => {
      console.error(`Could not launch ${name}: ${error.message}`);
      process.exitCode = 1;
    });
    child.unref();
  } finally {
    closeSync(out);
    closeSync(err);
  }
}
async function databaseReady() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 1000,
  });
  try {
    await client.connect();
    await client.query("SELECT 1");
    return true;
  } catch (error) {
    if (
      !["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "57P03"].includes(error.code)
    )
      throw new Error(
        `PostgreSQL cannot be used (${error.code || "connection error"}). Check DATABASE_URL privately.`,
      );
    return false;
  } finally {
    await client.end();
  }
}
async function appReady() {
  try {
    const response = await fetch(new URL("/login", appUrl), {
      signal: AbortSignal.timeout(2000),
    });
    const html = await response.text();
    if (!html.includes("KADPOLY"))
      throw new Error(
        "Another application is using APP_URL. Choose a different port.",
      );
    return response.status === 200;
  } catch (error) {
    if (error.message?.startsWith("Another application")) throw error;
    return false;
  }
}
async function waitFor(check, label) {
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error(
    `${label} did not become ready. See .local/*.log and .local/*.error.log.`,
  );
}
async function main() {
  if (!(await databaseReady())) {
    if (!["localhost", "127.0.0.1"].includes(databaseUrl.hostname))
      throw new Error(
        "The configured remote database is unavailable; no local substitute was started.",
      );
    if (!existsSync(resolve(root, ".local/postgres/PG_VERSION")))
      throw new Error(
        "The local database is not initialized. Follow README.md to run setup, migrations and seed first.",
      );
    console.log("Starting the existing local PostgreSQL database…");
    launch("postgres", ["scripts/local-postgres.mjs"]);
    await waitFor(databaseReady, "PostgreSQL");
  } else console.log("PostgreSQL is already running.");
  if (!(await appReady())) {
    console.log("Starting the attendance application…");
    launch("application", [
      "node_modules/next/dist/bin/next",
      "dev",
      "--webpack",
      "--hostname",
      appUrl.hostname,
      "--port",
      appUrl.port || "3100",
    ]);
    await waitFor(appReady, "The application");
  } else console.log("The attendance application is already running.");
  console.log(`Ready: ${new URL("/login", appUrl).href}`);
  console.log(
    "Both services run in the background. You can close this launcher terminal. Run it again safely if needed. Logs are in .local.",
  );
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
