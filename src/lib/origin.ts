type OriginEnvironment = Record<string, string | undefined>;

function normalizeOrigin(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password
    )
      return null;
    return url.origin;
  } catch {
    return null;
  }
}

// Trust configured origins only. Request Host/Forwarded headers and arbitrary
// *.vercel.app domains must never expand the CSRF allowlist.
export function trustedOrigins(
  env: OriginEnvironment = process.env,
): Set<string> {
  const origins = new Set<string>();
  const configured = normalizeOrigin(env.APP_URL);
  if (
    configured &&
    (env.VERCEL !== "1" ||
      (configured.startsWith("https://") &&
        !["localhost", "127.0.0.1", "[::1]"].includes(
          new URL(configured).hostname,
        )))
  )
    origins.add(configured);

  if (env.VERCEL === "1") {
    for (const name of [
      "VERCEL_PROJECT_PRODUCTION_URL",
      "VERCEL_URL",
      "VERCEL_BRANCH_URL",
    ]) {
      const hostname = env[name]?.trim();
      if (!hostname || /[\s/@?#\\]/.test(hostname)) continue;
      const origin = normalizeOrigin(`https://${hostname}`);
      if (origin) origins.add(origin);
    }
  } else if (env.NODE_ENV !== "production" && !env.APP_URL) {
    origins.add("http://localhost:3100");
  }

  return origins;
}

export function isTrustedOrigin(
  origin: string | null,
  env: OriginEnvironment = process.env,
): boolean {
  // Origin must itself be a serialized origin, not a URL with a path or credentials.
  return (
    origin !== null &&
    normalizeOrigin(origin) === origin &&
    trustedOrigins(env).has(origin)
  );
}
