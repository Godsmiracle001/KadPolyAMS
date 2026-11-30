import { describe, it, expect } from "vitest";
import { isTrustedOrigin, trustedOrigins } from "../lib/origin";

const production = {
  NODE_ENV: "production",
  VERCEL: "1",
  APP_URL: "http://localhost:3100",
  VERCEL_PROJECT_PRODUCTION_URL: "kad-poly-ams.vercel.app",
  VERCEL_URL: "kad-poly-ams-deployment-owner.vercel.app",
  VERCEL_BRANCH_URL: "kad-poly-ams-git-main-owner.vercel.app",
};

describe("Deployment-aware CSRF origin validation", () => {
  it("does not trust a stale localhost APP_URL on Vercel", () =>
    expect(isTrustedOrigin("http://localhost:3100", production)).toBe(false));
  it("accepts the production project URL despite a stale APP_URL", () =>
    expect(isTrustedOrigin("https://kad-poly-ams.vercel.app", production)).toBe(
      true,
    ));
  it("accepts the exact deployment and branch URLs supplied by Vercel", () => {
    expect(
      isTrustedOrigin(`https://${production.VERCEL_URL}`, production),
    ).toBe(true);
    expect(
      isTrustedOrigin(`https://${production.VERCEL_BRANCH_URL}`, production),
    ).toBe(true);
  });
  it("works when APP_URL is absent on Vercel", () =>
    expect(
      isTrustedOrigin("https://kad-poly-ams.vercel.app", {
        ...production,
        APP_URL: undefined,
      }),
    ).toBe(true));
  it("keeps custom APP_URL domains and normalizes configured trailing slashes", () =>
    expect(
      isTrustedOrigin("https://attendance.example.edu", {
        NODE_ENV: "production",
        APP_URL: "https://attendance.example.edu/",
      }),
    ).toBe(true));
  it.each([
    null,
    "null",
    "https://attacker.example",
    "https://another-app.vercel.app",
    "https://kad-poly-ams.vercel.app.attacker.example",
    "https://kad-poly-ams.vercel.app/login",
    "https://user:secret@kad-poly-ams.vercel.app",
  ])("rejects an untrusted or malformed origin: %s", (origin) =>
    expect(isTrustedOrigin(origin, production)).toBe(false),
  );
  it("does not use Vercel URL variables outside Vercel", () =>
    expect(
      isTrustedOrigin("https://kad-poly-ams.vercel.app", {
        ...production,
        VERCEL: undefined,
      }),
    ).toBe(false));
  it("does not infer trust from spoofed request headers", () => {
    const request = new Request(
      "https://kad-poly-ams.vercel.app/api/auth/login",
      {
        headers: {
          Origin: "https://attacker.example",
          Host: "attacker.example",
          "X-Forwarded-Host": "attacker.example",
        },
      },
    );
    expect(isTrustedOrigin(request.headers.get("Origin"), production)).toBe(
      false,
    );
  });
  it("supports local development and fails closed for unconfigured production", () => {
    expect(
      isTrustedOrigin("http://localhost:3100", { NODE_ENV: "development" }),
    ).toBe(true);
    expect(trustedOrigins({ NODE_ENV: "production" }).size).toBe(0);
  });
  it("ignores invalid configuration instead of crashing login", () => {
    expect(
      trustedOrigins({
        NODE_ENV: "production",
        APP_URL: "not a url",
        VERCEL: "1",
        VERCEL_URL: "host.example/unsafe",
      }).size,
    ).toBe(0);
  });
});
