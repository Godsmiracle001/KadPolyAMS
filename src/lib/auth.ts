import { cookies } from "next/headers";
import { randomBytes, createHash } from "node:crypto";
import { db } from "./db";
import type { Role } from "@/generated/prisma/client";
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export async function currentSession() {
  const raw = (await cookies()).get("ams_session")?.value;
  if (!raw) return null;
  const session = await db.authSession.findUnique({
    where: { id: digest(raw) },
    include: { user: { include: { student: true, lecturer: true } } },
  });
  return session && session.expiresAt > new Date() && session.user.isActive
    ? session
    : null;
}
export async function requireUser(roles?: Role[]) {
  const session = await currentSession();
  if (!session) throw new ApiError(401, "Please sign in.");
  if (roles && !roles.includes(session.user.role))
    throw new ApiError(403, "You do not have permission for this action.");
  return session;
}
export async function authorizeMutation(
  request: Request,
  session: NonNullable<Awaited<ReturnType<typeof currentSession>>>,
) {
  checkOrigin(request);
  if (request.headers.get("x-csrf-token") !== session.csrfToken)
    throw new ApiError(
      403,
      "Security token expired. Refresh the page and try again.",
    );
}
export function checkOrigin(request: Request) {
  const expected = new URL(process.env.APP_URL || "http://localhost:3100")
    .origin;
  if (request.headers.get("origin") !== expected)
    throw new ApiError(403, "Invalid request origin.");
}
export async function createSession(userId: string) {
  const token = randomBytes(32).toString("hex"),
    csrfToken = randomBytes(32).toString("hex");
  await db.authSession.create({
    data: {
      id: digest(token),
      userId,
      csrfToken,
      expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000),
    },
  });
  (await cookies()).set("ams_session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 8 * 60 * 60,
  });
  return csrfToken;
}
export function publicUser(user: {
  id: string;
  username: string;
  role: Role;
  mustChangePassword: boolean;
  student?: unknown;
  lecturer?: unknown;
}) {
  return {
    id: user.id,
    username: user.username,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
    student: user.student,
    lecturer: user.lecturer,
  };
}
