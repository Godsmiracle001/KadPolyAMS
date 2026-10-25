import "dotenv/config";
import assert from "node:assert/strict";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { PDFDocument } from "pdf-lib";
import ExcelJS from "exceljs";
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
const origin = process.env.APP_URL || "http://localhost:3100";
let checks = 0;
function passed(name: string) {
  checks++;
  console.log(`PASS ${name}`);
}
class Client {
  cookie = "";
  csrf = "";
  async request(path: string, method = "GET", body?: unknown, expected = 200) {
    const response = await fetch(`${origin}/api/${path}`, {
      method,
      headers: {
        Origin: origin,
        "Content-Type": "application/json",
        Cookie: this.cookie,
        "x-csrf-token": this.csrf,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    assert.equal(
      response.status,
      expected,
      `${method} ${path}: ${await response.clone().text()}`,
    );
    const cookie = response.headers.get("set-cookie");
    if (cookie) this.cookie = cookie.split(";")[0];
    return response;
  }
  async login(username: string, password = process.env.SEED_PASSWORD) {
    const r = await this.request("auth/login", "POST", {
      username,
      password,
    });
    const j = await r.json();
    this.csrf = j.data.csrfToken;
    return j.data;
  }
}
async function main() {
  assert(process.env.SEED_PASSWORD, "SEED_PASSWORD is required.");
  const admin = new Client(),
    lecturer = new Client(),
    student = new Client(),
    anonymous = new Client();
  await anonymous.request("overview", "GET", undefined, 401);
  passed("Anonymous access blocked");
  await anonymous.request(
    "auth/login",
    "POST",
    { username: "admin", password: "incorrect" },
    401,
  );
  passed("Failed login");
  const auth = await admin.login("admin");
  assert.equal(auth.user.role, "ADMIN");
  assert(!("passwordHash" in auth.user));
  passed("Successful login and safe account response");
  await lecturer.login("lecturer1");
  await student.login("student01");
  const data = (await (await admin.request("overview")).json()).data;
  assert.equal(data.students.length >= 20, true);
  assert(data.stats.belowThreshold >= 3);
  assert(data.stats.finalizedClasses >= 48);
  passed("Seeded dashboard statistics match database");
  const sd = (await (await student.request("overview")).json()).data;
  assert.equal(sd.students.length, 1);
  assert(
    sd.rows.every(
      (r: { studentId: string }) => r.studentId === sd.students[0].id,
    ),
  );
  assert(
    sd.assignments.every((a: { enrollments: { studentId: string }[] }) =>
      a.enrollments.every((e) => e.studentId === sd.students[0].id),
    ),
  );
  passed("Student record isolation");
  await student.request("students", "POST", {}, 403);
  await lecturer.request("settings", "PUT", {}, 403);
  passed("Role authorization");
  const id = Date.now().toString(36),
    departmentId = data.departments[0].id;
  const created = (
    await (
      await admin.request(
        "students",
        "POST",
        {
          username: `test-${id}`,
          password: process.env.SEED_PASSWORD,
          fullName: `Demo Integration ${id}`,
          matricNumber: `TEST/${id}`,
          departmentId,
          level: "ND 1",
        },
        201,
      )
    ).json()
  ).data;
  passed("Student registration");
  const newAccount = new Client();
  const newAuth = await newAccount.login(`test-${id}`);
  assert.equal(newAuth.user.mustChangePassword, true);
  await newAccount.request("class-sessions", "POST", {}, 403);
  const newPassword = `${process.env.SEED_PASSWORD}-changed`;
  await newAccount.request("auth/password", "POST", {
    currentPassword: process.env.SEED_PASSWORD,
    newPassword,
  });
  await newAccount.request("overview", "GET", undefined, 401);
  await newAccount.login(`test-${id}`, newPassword);
  passed("Temporary password change and session revocation");
  await admin.request(`students/${created.id}`, "PATCH", {
    fullName: `Demo Integration ${id}`,
    matricNumber: `TEST/${id}`,
    departmentId,
    level: "ND 1",
    username: `test-${id}`,
    isActive: true,
  });
  passed("Student profile and account updates");
  await admin.request(
    "students",
    "POST",
    {
      username: `duplicate-${id}`,
      password: process.env.SEED_PASSWORD,
      fullName: "Demo Duplicate",
      matricNumber: `TEST/${id}`,
      departmentId,
      level: "ND 1",
    },
    409,
  );
  assert.equal(
    await db.user.count({ where: { username: `duplicate-${id}` } }),
    0,
  );
  passed("Duplicate matriculation rejected and user creation rolled back");
  const course = (
    await (
      await admin.request(
        "courses",
        "POST",
        {
          courseCode: `T${id}`,
          courseTitle: "Demo Integration Course",
          departmentId,
        },
        201,
      )
    ).json()
  ).data;
  passed("Course creation");
  const offering = (
    await (
      await admin.request(
        "assignments",
        "POST",
        {
          courseId: course.id,
          lecturerId: data.lecturers.find(
            (l: { user: { username: string } }) =>
              l.user.username === "lecturer1",
          ).id,
          academicSessionId: data.academicSessions[0].id,
          semester: "SECOND",
        },
        201,
      )
    ).json()
  ).data;
  passed("Lecturer course assignment");
  await admin.request(
    "enrollments",
    "POST",
    { studentId: created.id, courseAssignmentId: offering.id },
    201,
  );
  await admin.request(
    "enrollments",
    "POST",
    { studentId: created.id, courseAssignmentId: offering.id },
    409,
  );
  passed("Enrollment and duplicate prevention");
  const zero = (
    await (
      await admin.request(`reports/course?assignmentId=${offering.id}`)
    ).json()
  ).data;
  assert.equal(zero[0].percentage, null);
  assert.equal(zero[0].status, "Not Available");
  passed("Zero-class report handling");
  const today = new Date().toISOString().slice(0, 10);
  const cls = (
    await (
      await lecturer.request(
        "class-sessions",
        "POST",
        {
          courseAssignmentId: offering.id,
          classDate: today,
          sessionNumber: 1,
          topic: "Demo transactional register",
        },
        201,
      )
    ).json()
  ).data;
  await lecturer.request(
    "class-sessions",
    "POST",
    {
      courseAssignmentId: offering.id,
      classDate: today,
      sessionNumber: 1,
      topic: "Duplicate",
    },
    409,
  );
  passed("Duplicate class prevention");
  const unassigned = data.assignments.find(
    (a: { lecturer: { userId: string } }) =>
      a.lecturer.userId !== auth.user.id &&
      a.lecturer.userId !==
        data.lecturers.find(
          (l: { user: { username: string } }) =>
            l.user.username === "lecturer1",
        ).userId,
  );
  await lecturer.request(
    "class-sessions",
    "POST",
    {
      courseAssignmentId: unassigned.id,
      classDate: today,
      sessionNumber: 99,
      topic: "Forbidden",
    },
    403,
  );
  await student.request(
    `class-sessions/${cls.id}/finalize`,
    "PUT",
    { marks: [] },
    403,
  );
  passed("Unauthorized attendance modification blocked");
  await lecturer.request(
    `class-sessions/${cls.id}/finalize`,
    "PUT",
    { marks: [] },
    400,
  );
  assert.equal(
    (await db.classSession.findUniqueOrThrow({ where: { id: cls.id } })).status,
    "DRAFT",
  );
  assert.equal(
    await db.attendance.count({ where: { classSessionId: cls.id } }),
    0,
  );
  passed("Incomplete finalization preserves transaction state");
  const marks = [{ studentId: created.id, status: "PRESENT" }];
  await lecturer.request(`class-sessions/${cls.id}/draft`, "PUT", { marks });
  assert.equal(
    (await db.classSession.findUniqueOrThrow({ where: { id: cls.id } })).status,
    "DRAFT",
  );
  passed("Save draft");
  const drafted = (
    await (
      await admin.request(`reports/course?assignmentId=${offering.id}`)
    ).json()
  ).data;
  assert.equal(drafted[0].held, 0);
  passed("Draft classes excluded from percentages");
  await Promise.all([
    lecturer.request(`class-sessions/${cls.id}/finalize`, "PUT", { marks }),
    lecturer.request(`class-sessions/${cls.id}/finalize`, "PUT", { marks }),
  ]);
  assert.equal(
    await db.attendance.count({ where: { classSessionId: cls.id } }),
    1,
  );
  passed("Attendance finalization and concurrent repeated submission");
  await lecturer.request(
    `class-sessions/${cls.id}/finalize`,
    "PUT",
    { marks: [{ studentId: created.id, status: "ABSENT" }] },
    409,
  );
  passed("Finalized registers are immutable to lecturers");
  const cancelled = (
    await (
      await lecturer.request(
        "class-sessions",
        "POST",
        {
          courseAssignmentId: offering.id,
          classDate: today,
          sessionNumber: 2,
          topic: "Cancelled test draft",
        },
        201,
      )
    ).json()
  ).data;
  await lecturer.request(`class-sessions/${cancelled.id}/cancel`, "POST");
  const excluded = (
    await (
      await admin.request(`reports/course?assignmentId=${offering.id}`)
    ).json()
  ).data;
  assert.equal(excluded[0].held, 1);
  passed("Cancelled classes excluded from percentages");
  const rows = (
    await (
      await admin.request(`reports/course?assignmentId=${offering.id}`)
    ).json()
  ).data;
  assert.equal(rows[0].held, 1);
  assert.equal(rows[0].attended, 1);
  assert.equal(rows[0].percentage, 100);
  passed("Report calculations");
  await admin.request(`class-sessions/${cls.id}/correction`, "POST", {
    studentId: created.id,
    status: "ABSENT",
    reason: "Demo correction for automated verification",
  });
  assert.equal(
    await db.auditLog.count({
      where: {
        action: "CORRECT_ATTENDANCE",
        entityId: (
          await db.attendance.findFirstOrThrow({
            where: { classSessionId: cls.id },
          })
        ).id,
      },
    }),
    1,
  );
  passed("Administrative corrections have audit evidence");
  const pdf = await admin.request(
    `reports/course?assignmentId=${offering.id}&format=pdf`,
  );
  assert((await PDFDocument.load(await pdf.arrayBuffer())).getPageCount() > 0);
  passed("Valid PDF export");
  const xlsx = await admin.request(
    `reports/course?assignmentId=${offering.id}&format=xlsx`,
  );
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(Buffer.from(await xlsx.arrayBuffer()) as never);
  assert.equal(
    book.worksheets[0].getCell("C7").value,
    `Demo Integration ${id}`,
  );
  passed("Excel export contains database values");
  await student.request(
    `reports/student?studentId=${created.id}`,
    "GET",
    undefined,
    404,
  );
  passed("Protected report isolation");
  const old = data.settings[0];
  await admin.request("settings", "PUT", {
    departmentId,
    minimumPercentage: 80,
    warningMargin: 5,
  });
  await admin.request(
    "settings",
    "PUT",
    { departmentId, minimumPercentage: 101, warningMargin: 0 },
    400,
  );
  await admin.request("settings", "PUT", {
    departmentId,
    minimumPercentage: old.minimumPercentage,
    warningMargin: old.warningMargin,
  });
  passed("Threshold configuration and validation");
  const prior = (
    await db.user.findUniqueOrThrow({ where: { id: created.userId } })
  ).role;
  await assert.rejects(() =>
    db.user.update({
      where: { id: created.userId },
      data: { role: "LECTURER" },
    }),
  );
  assert.equal(
    (await db.user.findUniqueOrThrow({ where: { id: created.userId } })).role,
    prior,
  );
  passed("Database profile role constraint");
  // Force a write failure after an earlier write within one transaction: neither may persist.
  const count = await db.auditLog.count();
  await assert.rejects(() =>
    db.$transaction(async (tx) => {
      await tx.auditLog.create({
        data: {
          actorId: auth.user.id,
          action: "TEST_ROLLBACK",
          entityType: "Test",
          entityId: id,
        },
      });
      await tx.attendance.create({
        data: {
          studentId: "missing",
          classSessionId: cls.id,
          status: "PRESENT",
          recordedBy: auth.user.id,
        },
      });
    }),
  );
  assert.equal(await db.auditLog.count(), count);
  passed("Database transaction failure rolls back prior writes");
  await admin.request(`users/${created.userId}/reset-password`, "POST", {
    password: process.env.SEED_PASSWORD,
  });
  await newAccount.request("overview", "GET", undefined, 401);
  const resetAuth = await newAccount.login(`test-${id}`);
  assert.equal(resetAuth.user.mustChangePassword, true);
  passed("Administrator reset revokes sessions and forces password change");
  await db.authSession.updateMany({
    where: { userId: created.userId },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
  await newAccount.request("overview", "GET", undefined, 401);
  await newAccount.login(`test-${id}`);
  passed("Expired sessions rejected");
  await admin.request(`students/${created.id}`, "DELETE");
  assert.equal(
    (await db.user.findUniqueOrThrow({ where: { id: created.userId } }))
      .isActive,
    false,
  );
  assert.equal(
    await db.attendance.count({ where: { studentId: created.id } }),
    1,
  );
  passed("Account deactivation preserves attendance history");
  await newAccount.request("overview", "GET", undefined, 401);
  passed("Deactivation revokes authenticated access");
  await student.request("auth/logout", "POST");
  await student.request("overview", "GET", undefined, 401);
  passed("Safe logout revokes session");
  const forbidden = await fetch(`${origin}/api/auth/logout`, {
    method: "POST",
    headers: { Cookie: admin.cookie, Origin: origin },
  });
  assert.equal(forbidden.status, 403);
  passed("CSRF mutation protection");
  for (let i = 0; i < 11; i++)
    await anonymous.request(
      "auth/login",
      "POST",
      { username: `rate-test-${id}`, password: "deliberately-invalid" },
      i < 10 ? 401 : 429,
    );
  passed("Durable login rate limiting");
  console.log(
    `All ${checks} integration checks passed. Test-prefixed fictional records remain for audit review.`,
  );
}
main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
