import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { hash, verify } from "@node-rs/argon2";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  ApiError,
  requireUser,
  authorizeMutation,
  checkOrigin,
  createSession,
  publicUser,
} from "@/lib/auth";
import * as v from "@/lib/validation";
import { overview, assignmentScope } from "@/services/data";
import { saveRegister, audit } from "@/services/attendance";
import { exportReport } from "@/lib/reports";
import { randomBytes } from "node:crypto";
const dummyPasswordHash = hash(randomBytes(32).toString("hex"));
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ path: string[] }> };
const json = (data: unknown, status = 200) =>
  NextResponse.json(
    { data },
    { status, headers: { "Cache-Control": "no-store" } },
  );
async function handle(request: Request, context: Context) {
  try {
    const { path } = await context.params;
    const route = path.join("/"),
      method = request.method,
      url = new URL(request.url);
    const body = async () => {
      try {
        return await request.json();
      } catch {
        throw new ApiError(400, "A valid JSON body is required.");
      }
    };
    if (route === "auth/login" && method === "POST") {
      checkOrigin(request);
      const input = v.credentials.parse(await body());
      // Account-based limiter is durable across application instances; do not trust client proxy headers.
      const attempt = await db.loginAttempt.upsert({
        where: { key: input.username },
        create: { key: input.username },
        update: { count: { increment: 1 } },
      });
      if (Date.now() - attempt.windowStart.getTime() > 15 * 60 * 1000)
        await db.loginAttempt.update({
          where: { key: input.username },
          data: { count: 1, windowStart: new Date() },
        });
      else if (attempt.count > 10)
        throw new ApiError(
          429,
          "Too many sign-in attempts. Try again in 15 minutes.",
        );
      const user = await db.user.findUnique({
        where: { username: input.username },
      });
      const valid = await verify(
        user?.passwordHash ?? (await dummyPasswordHash),
        input.password,
      );
      if (!user || !user.isActive || !valid)
        throw new ApiError(401, "Invalid username or password.");
      await db.loginAttempt.deleteMany({ where: { key: input.username } });
      const csrfToken = await createSession(user.id);
      await audit(user.id, "LOGIN", "User", user.id);
      return json({ user: publicUser(user), csrfToken });
    }
    const session = await requireUser();
    const user = session.user;
    if (method !== "GET") await authorizeMutation(request, session);
    if (route === "auth/me" && method === "GET")
      return json({ user: publicUser(user), csrfToken: session.csrfToken });
    if (route === "auth/logout" && method === "POST") {
      await db.authSession.delete({ where: { id: session.id } });
      (await cookies()).delete("ams_session");
      return json({ message: "Signed out." });
    }
    if (route === "auth/password" && method === "POST") {
      const input = z
        .object({ currentPassword: z.string(), newPassword: v.password })
        .parse(await body());
      if (!(await verify(user.passwordHash, input.currentPassword)))
        throw new ApiError(400, "Current password is incorrect.");
      await db.$transaction([
        db.user.update({
          where: { id: user.id },
          data: {
            passwordHash: await hash(input.newPassword),
            mustChangePassword: false,
          },
        }),
        db.authSession.deleteMany({ where: { userId: user.id } }),
      ]);
      (await cookies()).delete("ams_session");
      return json({ message: "Password changed. Sign in again." });
    }
    if (user.mustChangePassword && method !== "GET")
      throw new ApiError(
        403,
        "Change your temporary password in Account Settings first.",
      );
    if (route === "overview" && method === "GET")
      return json(await overview(user));
    if (route.startsWith("reports") && method === "GET") {
      const data = await overview(user);
      let rows = data.rows;
      const assignment = url.searchParams.get("assignmentId"),
        student = url.searchParams.get("studentId"),
        academicSessionId = url.searchParams.get("academicSessionId"),
        level = url.searchParams.get("level"),
        departmentId = url.searchParams.get("departmentId");
      if (assignment) {
        if (!data.assignments.some((a) => a.id === assignment))
          throw new ApiError(404, "Course offering not found.");
        rows = rows.filter((r) => r.assignmentId === assignment);
      }
      if (student) {
        if (!data.students.some((s) => s.id === student))
          throw new ApiError(404, "Student not found.");
        rows = rows.filter((r) => r.studentId === student);
      }
      if (academicSessionId)
        rows = rows.filter((r) => r.academicSessionId === academicSessionId);
      if (level) rows = rows.filter((r) => r.level === level);
      if (departmentId)
        rows = rows.filter((r) => r.departmentId === departmentId);
      if (path[1] === "low")
        rows = rows.filter((r) => r.status === "Below Threshold");
      const format = url.searchParams.get("format");
      if (format === "pdf" || format === "xlsx") {
        const included = new Set(rows.map((row) => row.assignmentId));
        const classesHeld = data.assignments
          .filter((a) =>
            assignment ? a.id === assignment : included.has(a.id),
          )
          .reduce(
            (sum, a) =>
              sum +
              a.classSessions.filter((c) => c.status === "FINALIZED").length,
            0,
          );
        const result = await exportReport(
          rows,
          format,
          path[1] || "attendance",
          classesHeld,
        );
        return new Response(new Uint8Array(result), {
          headers: {
            "Content-Type":
              format === "pdf"
                ? "application/pdf"
                : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "Content-Disposition": `attachment; filename="kadpoly-${path[1] || "attendance"}.${format}"`,
            "Cache-Control": "no-store",
          },
        });
      }
      return json(rows);
    }
    if (route === "assignments" && method === "GET")
      return json(
        await db.courseAssignment.findMany({
          where: assignmentScope(user),
          include: { course: true, lecturer: true, academicSession: true },
        }),
      );
    if (route === "class-sessions" && method === "GET")
      return json(
        await db.classSession.findMany({
          where: { assignment: assignmentScope(user) },
          include: {
            attendance: {
              where:
                user.role === "STUDENT"
                  ? { studentId: user.student?.id || "_none" }
                  : {},
            },
          },
        }),
      );
    if (path[0] === "class-sessions") {
      await requireUser(["ADMIN", "LECTURER"]);
      if (path.length === 1 && method === "POST") {
        const input = v.classInput.parse(await body());
        const a = await db.courseAssignment.findFirst({
          where: { id: input.courseAssignmentId, ...assignmentScope(user) },
        });
        if (!a) throw new ApiError(403, "You are not assigned to this course.");
        const cls = await db.classSession.create({
          data: {
            ...input,
            classDate: new Date(input.classDate),
            createdBy: user.id,
          },
        });
        await audit(user.id, "CREATE_CLASS", "ClassSession", cls.id);
        return json(cls, 201);
      }
      const id = path[1];
      if (method === "GET") {
        const cls = await db.classSession.findFirst({
          where: { id, assignment: assignmentScope(user) },
          include: {
            attendance: true,
            assignment: {
              include: { enrollments: { include: { student: true } } },
            },
          },
        });
        if (!cls) throw new ApiError(404, "Class not found.");
        return json(cls);
      }
      if (method === "PUT" && ["draft", "finalize"].includes(path[2])) {
        const input = v.marksInput.parse(await body());
        return json(
          await saveRegister(user, id, input.marks, path[2] === "finalize"),
        );
      }
      if (path[2] === "cancel" && method === "POST") {
        await db.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT id FROM "ClassSession" WHERE id = ${id} FOR UPDATE`;
          const cls = await tx.classSession.findFirst({
            where: { id, assignment: assignmentScope(user) },
          });
          if (!cls) throw new ApiError(404, "Class not found.");
          if (cls.status === "FINALIZED")
            throw new ApiError(409, "A finalized class cannot be cancelled.");
          await tx.classSession.update({
            where: { id },
            data: { status: "CANCELLED" },
          });
          await tx.auditLog.create({
            data: {
              actorId: user.id,
              action: "CANCEL_CLASS",
              entityType: "ClassSession",
              entityId: id,
            },
          });
        });
        return json({ message: "Class cancelled." });
      }
      if (path[2] === "correction" && method === "POST") {
        await requireUser(["ADMIN"]);
        const input = z
          .object({
            studentId: z.string(),
            status: z.enum(["PRESENT", "ABSENT"]),
            reason: z.string().trim().min(10).max(500),
          })
          .parse(await body());
        await db.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT id FROM "ClassSession" WHERE id = ${id} FOR UPDATE`;
          const cls = await tx.classSession.findUnique({ where: { id } });
          if (cls?.status !== "FINALIZED")
            throw new ApiError(
              409,
              "Only finalized attendance can be corrected.",
            );
          const old = await tx.attendance.findUnique({
            where: {
              studentId_classSessionId: {
                studentId: input.studentId,
                classSessionId: id,
              },
            },
          });
          if (!old) throw new ApiError(404, "Attendance record not found.");
          await tx.attendance.update({
            where: { id: old.id },
            data: { status: input.status, recordedBy: user.id },
          });
          await tx.auditLog.create({
            data: {
              actorId: user.id,
              action: "CORRECT_ATTENDANCE",
              entityType: "Attendance",
              entityId: old.id,
              metadata: {
                before: old.status,
                after: input.status,
                reason: input.reason,
              },
            },
          });
        });
        return json({ message: "Correction saved with audit trail." });
      }
    }
    // Every administrative endpoint is protected on the server.
    await requireUser(["ADMIN"]);
    if (route === "students" && method === "GET")
      return json((await overview(user)).students);
    if (route === "lecturers" && method === "GET")
      return json((await overview(user)).lecturers);
    if (route === "courses" && method === "GET")
      return json(await db.course.findMany());
    if (route === "academic-sessions" && method === "GET")
      return json(await db.academicSession.findMany());
    if (route === "enrollments" && method === "GET")
      return json(
        await db.enrollment.findMany({
          include: { student: true, assignment: { include: { course: true } } },
        }),
      );
    if (route === "settings" && method === "GET")
      return json(await db.attendanceSettings.findMany());
    if (["students", "lecturers"].includes(path[0])) {
      const student = path[0] === "students";
      if (method === "POST" && path.length === 1) {
        const input = student
          ? v.studentInput.parse(await body())
          : v.lecturerInput.parse(await body());
        const { username, password, ...profile } = input;
        const passwordHash = await hash(password);
        const result = await db.$transaction(async (tx) => {
          const account = await tx.user.create({
            data: {
              username,
              passwordHash,
              role: student ? "STUDENT" : "LECTURER",
            },
          });
          const data = student
            ? await tx.student.create({
                data: {
                  ...(profile as z.infer<typeof v.studentInput>),
                  userId: account.id,
                },
              })
            : await tx.lecturer.create({
                data: {
                  ...(profile as z.infer<typeof v.lecturerInput>),
                  userId: account.id,
                },
              });
          await tx.auditLog.create({
            data: {
              actorId: user.id,
              action: "CREATE",
              entityType: path[0],
              entityId: data.id,
            },
          });
          return data;
        });
        return json(result, 201);
      }
      if (path[1]) {
        const profile = student
          ? await db.student.findUnique({ where: { id: path[1] } })
          : await db.lecturer.findUnique({ where: { id: path[1] } });
        if (!profile) throw new ApiError(404, "Profile not found.");
        if (method === "GET") return json(profile);
        if (method === "PATCH") {
          const input = z
            .object({
              fullName: z.string().trim().min(2).max(120),
              level: z.enum(["ND 1", "ND 2", "HND 1", "HND 2"]).optional(),
              matricNumber: z.string().trim().min(2).max(120).optional(),
              staffId: z.string().trim().min(2).max(120).optional(),
              departmentId: z.string().min(1).optional(),
              username: z
                .string()
                .trim()
                .toLowerCase()
                .min(3)
                .max(100)
                .optional(),
              isActive: z.boolean().optional(),
            })
            .parse(await body());
          await db.$transaction(async (tx) => {
            if (student)
              await tx.student.update({
                where: { id: profile.id },
                data: {
                  fullName: input.fullName,
                  level: input.level,
                  matricNumber: input.matricNumber,
                  departmentId: input.departmentId,
                },
              });
            else
              await tx.lecturer.update({
                where: { id: profile.id },
                data: {
                  fullName: input.fullName,
                  staffId: input.staffId,
                  departmentId: input.departmentId,
                },
              });
            if (input.isActive !== undefined || input.username !== undefined) {
              await tx.user.update({
                where: { id: profile.userId },
                data: { isActive: input.isActive, username: input.username },
              });
              if (input.isActive === false)
                await tx.authSession.deleteMany({
                  where: { userId: profile.userId },
                });
            }
            await tx.auditLog.create({
              data: {
                actorId: user.id,
                action: "UPDATE_PROFILE",
                entityType: path[0],
                entityId: profile.id,
                metadata: input,
              },
            });
          });
          return json({ message: "Profile updated." });
        }
        if (method === "DELETE") {
          await db.$transaction([
            db.user.update({
              where: { id: profile.userId },
              data: { isActive: false },
            }),
            db.authSession.deleteMany({ where: { userId: profile.userId } }),
          ]);
          await audit(user.id, "DEACTIVATE", path[0], profile.id);
          return json({ message: "Account deactivated; history preserved." });
        }
      }
    }
    if (route === "courses" && method === "POST") {
      const item = await db.course.create({
        data: v.courseInput.parse(await body()),
      });
      await audit(user.id, "CREATE", "Course", item.id);
      return json(item, 201);
    }
    if (path[0] === "courses" && path[1] && method === "PATCH") {
      const item = await db.course.update({
        where: { id: path[1] },
        data: v.courseInput.parse(await body()),
      });
      await audit(user.id, "UPDATE", "Course", item.id);
      return json(item);
    }
    if (route === "assignments" && method === "POST") {
      const input = v.assignmentInput.parse(await body());
      const lecturer = await db.lecturer.findUnique({
        where: { id: input.lecturerId },
        include: { user: true },
      });
      if (!lecturer?.user.isActive)
        throw new ApiError(400, "Choose an active lecturer.");
      const item = await db.courseAssignment.create({ data: input });
      await audit(user.id, "ASSIGN_COURSE", "CourseAssignment", item.id);
      return json(item, 201);
    }
    if (path[0] === "assignments" && path[1] && method === "PATCH") {
      const input = z
        .object({ lecturerId: z.string().min(1) })
        .parse(await body());
      const lecturer = await db.lecturer.findUnique({
        where: { id: input.lecturerId },
        include: { user: true },
      });
      if (!lecturer?.user.isActive)
        throw new ApiError(400, "Choose an active lecturer.");
      const item = await db.$transaction(async (tx) => {
        const before = await tx.courseAssignment.findUnique({
          where: { id: path[1] },
        });
        if (!before) throw new ApiError(404, "Course offering not found.");
        const result = await tx.courseAssignment.update({
          where: { id: path[1] },
          data: input,
        });
        await tx.auditLog.create({
          data: {
            actorId: user.id,
            action: "REASSIGN_COURSE",
            entityType: "CourseAssignment",
            entityId: result.id,
            metadata: {
              previousLecturerId: before.lecturerId,
              lecturerId: input.lecturerId,
            },
          },
        });
        return result;
      });
      return json(item);
    }
    if (route === "academic-sessions" && method === "POST") {
      const input = v.sessionInput.parse(await body());
      const item = await db.$transaction(async (tx) => {
        if (input.isActive)
          await tx.academicSession.updateMany({ data: { isActive: false } });
        return tx.academicSession.create({ data: input });
      });
      await audit(user.id, "CREATE", "AcademicSession", item.id);
      return json(item, 201);
    }
    if (path[0] === "academic-sessions" && path[1] && method === "PATCH") {
      const input = z.object({ isActive: z.boolean() }).parse(await body());
      const item = await db.$transaction(async (tx) => {
        if (input.isActive)
          await tx.academicSession.updateMany({ data: { isActive: false } });
        return tx.academicSession.update({
          where: { id: path[1] },
          data: input,
        });
      });
      await audit(user.id, "UPDATE", "AcademicSession", item.id);
      return json(item);
    }
    if (route === "enrollments" && method === "POST") {
      const input = v.enrollmentInput.parse(await body());
      const student = await db.student.findUnique({
        where: { id: input.studentId },
        include: { user: true },
      });
      if (!student?.user.isActive)
        throw new ApiError(400, "Choose an active student.");
      const item = await db.enrollment.create({ data: input });
      await audit(user.id, "ENROLL", "Enrollment", item.id);
      return json(item, 201);
    }
    if (route === "settings" && method === "PUT") {
      const input = v.settingsInput.parse(await body());
      const item = await db.attendanceSettings.upsert({
        where: { departmentId: input.departmentId },
        create: { ...input, updatedBy: user.id },
        update: { ...input, updatedBy: user.id },
      });
      await audit(
        user.id,
        "UPDATE_THRESHOLD",
        "AttendanceSettings",
        item.id,
        input,
      );
      return json(item);
    }
    if (
      path[0] === "users" &&
      path[2] === "reset-password" &&
      method === "POST"
    ) {
      const input = z.object({ password: v.password }).parse(await body());
      await db.$transaction([
        db.user.update({
          where: { id: path[1] },
          data: {
            passwordHash: await hash(input.password),
            mustChangePassword: true,
          },
        }),
        db.authSession.deleteMany({ where: { userId: path[1] } }),
      ]);
      await audit(user.id, "RESET_PASSWORD", "User", path[1]);
      return json({ message: "Temporary password set. All sessions revoked." });
    }
    throw new ApiError(404, "Endpoint not found.");
  } catch (error) {
    if (error instanceof ApiError)
      return NextResponse.json(
        { error: { message: error.message } },
        { status: error.status },
      );
    if (error instanceof z.ZodError)
      return NextResponse.json(
        {
          error: {
            message: error.issues
              .map((i) => `${i.path.join(".")}: ${i.message}`)
              .join(" "),
          },
        },
        { status: 400 },
      );
    const code = (error as { code?: string }).code;
    if (
      ["P1001", "P1002", "P1017", "ECONNREFUSED", "ETIMEDOUT"].includes(
        code || "",
      )
    )
      return NextResponse.json(
        {
          error: {
            message:
              process.env.NODE_ENV === "production"
                ? "The database is temporarily unavailable. Please try again shortly."
                : "The database is not available. Start PostgreSQL with npm.cmd run db:local in a separate terminal, keep it open, then try again.",
          },
        },
        { status: 503, headers: { "Retry-After": "5" } },
      );
    if (code === "P2002")
      return NextResponse.json(
        {
          error: {
            message: "This record already exists. Check unique identifiers.",
          },
        },
        { status: 409 },
      );
    if (code === "P2003")
      return NextResponse.json(
        {
          error: { message: "A related record is invalid or is still in use." },
        },
        { status: 400 },
      );
    if (code === "P2025")
      return NextResponse.json(
        { error: { message: "Record not found." } },
        { status: 404 },
      );
    console.error("API failure", error);
    return NextResponse.json(
      {
        error: {
          message: "The request could not be completed. Please try again.",
        },
      },
      { status: 500 },
    );
  }
}
export {
  handle as GET,
  handle as POST,
  handle as PUT,
  handle as PATCH,
  handle as DELETE,
};
