import { existsSync, writeFileSync, mkdirSync } from "node:fs";
import { randomBytes } from "node:crypto";
if (existsSync(".env")) {
  console.log("Existing .env preserved.");
  process.exit(0);
}
const secret = randomBytes(24).toString("hex");
mkdirSync(".local", { recursive: true });
writeFileSync(
  ".env",
  `DATABASE_URL="postgresql://ams:${secret}@localhost:5432/kadpoly?schema=public"\nAPP_URL="http://localhost:3100"\nSEED_PASSWORD="${randomBytes(18).toString("base64url")}"\nALLOW_DEMO_SEED="true"\n`,
  { mode: 0o600 },
);
console.log(
  "Created private .env with random development credentials. Configure DATABASE_URL for your PostgreSQL server. Read SEED_PASSWORD locally to sign in as admin after seeding.",
);
