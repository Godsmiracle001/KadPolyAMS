import "dotenv/config";
import { Client } from "pg";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
const original = process.env.DATABASE_URL;
const databaseName = `kadpoly_bootstrap_test_${Date.now()}`;
assert(/^kadpoly_bootstrap_test_\d+$/.test(databaseName));
const owner = new Client({ connectionString: original });
await owner.connect();
let created = false;
try {
  await owner.query(`CREATE DATABASE "${databaseName}"`);
  created = true;
  const url = new URL(original);
  url.pathname = `/${databaseName}`;
  const env = {
    ...process.env,
    DATABASE_URL: url.toString(),
    NODE_ENV: "production",
    ALLOW_DEMO_SEED: "false",
    ADMIN_INITIAL_USERNAME: "bootstrap-check",
    ADMIN_INITIAL_PASSWORD: randomBytes(24).toString("hex"),
  };
  const run = (args) =>
    spawnSync(process.execPath, args, {
      env,
      encoding: "utf8",
      windowsHide: true,
    });
  let result = run(["node_modules/prisma/build/index.js", "migrate", "deploy"]);
  assert.equal(result.status, 0, result.stderr);
  result = run(["node_modules/tsx/dist/cli.mjs", "scripts/bootstrap-admin.ts"]);
  assert.equal(result.status, 0, result.stderr);
  const check = new Client({ connectionString: url.toString() });
  await check.connect();
  try {
    const users = await check.query(
      'SELECT role,"mustChangePassword" FROM "User"',
    );
    assert.equal(users.rowCount, 1);
    assert.equal(users.rows[0].role, "ADMIN");
    assert.equal(users.rows[0].mustChangePassword, true);
    assert.equal(
      (await check.query('SELECT COUNT(*)::int AS count FROM "Student"'))
        .rows[0].count,
      0,
    );
    assert.equal(
      (await check.query('SELECT COUNT(*)::int AS count FROM "AuditLog"'))
        .rows[0].count,
      1,
    );
  } finally {
    await check.end();
  }
  result = run(["node_modules/tsx/dist/cli.mjs", "scripts/bootstrap-admin.ts"]);
  assert.notEqual(result.status, 0);
  result = run(["node_modules/tsx/dist/cli.mjs", "prisma/seed.ts"]);
  assert.notEqual(result.status, 0);
  console.log(
    "PASS clean production bootstrap, forced password change, repeat-bootstrap guard, production seed refusal",
  );
} finally {
  if (created) await owner.query(`DROP DATABASE "${databaseName}"`);
  await owner.end();
}
