import "dotenv/config";
import EmbeddedPostgres from "embedded-postgres";
import { existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
const url = new URL(process.env.DATABASE_URL || "");
if (!["localhost", "127.0.0.1"].includes(url.hostname))
  throw new Error(
    "This helper only starts a local development PostgreSQL server.",
  );
mkdirSync(".local", { recursive: true });
const pg = new EmbeddedPostgres({
  databaseDir: resolve(".local/postgres"),
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  port: Number(url.port || 5432),
  persistent: true,
  authMethod: "scram-sha-256",
  postgresFlags: ["-h", "127.0.0.1"],
  onLog: () => {},
  onError: (message) => {
    if (String(message).includes("FATAL")) console.error(String(message));
  },
});
if (!existsSync(".local/postgres/PG_VERSION")) await pg.initialise();
await pg.start();
const name = url.pathname.slice(1);
const client = pg.getPgClient();
await client.connect();
const result = await client.query(
  "SELECT 1 FROM pg_database WHERE datname=$1",
  [name],
);
if (!result.rowCount) await pg.createDatabase(name);
await client.end();
console.log(
  "Local PostgreSQL is ready. Keep this terminal open. Use another terminal for npm run db:migrate, npm run seed, and npm run dev.",
);
let closing = false;
async function stop() {
  if (closing) return;
  closing = true;
  await pg.stop();
  process.exit(0);
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
setInterval(() => {}, 60000);
