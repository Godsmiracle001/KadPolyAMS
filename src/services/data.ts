import { db } from "@/lib/db";
import { percentage, attendanceStatus, aggregate } from "@/lib/attendance";
import type { Prisma, Role } from "@/generated/prisma/client";
export type Actor = {
  id: string;
  role: Role;
  student: { id: string } | null;
  lecturer: { id: string } | null;
};
export function assignmentScope(
  user: Actor,
): Prisma.CourseAssignmentWhereInput {
  return user.role === "ADMIN"
    ? {}
    : user.role === "LECTURER"
      ? { lecturerId: user.lecturer?.id || "_none" }
      : { enrollments: { some: { studentId: user.student?.id || "_none" } } };
}
export async function overview(user: Actor) {
  const scope = assignmentScope(user);
  const [
    departments,
    students,
    lecturers,
    courses,
    academicSessions,
    assignments,
    settings,
    recentActivity,
  ] = await Promise.all([
    db.department.findMany(),
    db.student.findMany({
      where:
        user.role === "STUDENT"
          ? { id: user.student?.id || "_none" }
          : user.role === "LECTURER"
            ? { enrollments: { some: { assignment: scope } } }
            : {},
      include: {
        user: { select: { isActive: true, username: true } },
        department: true,
      },
      orderBy: { fullName: "asc" },
    }),
    user.role === "ADMIN"
      ? db.lecturer.findMany({
          include: { user: { select: { isActive: true, username: true } } },
          orderBy: { fullName: "asc" },
        })
      : [],
    db.course.findMany({
      where: user.role === "ADMIN" ? {} : { assignments: { some: scope } },
      orderBy: { courseCode: "asc" },
    }),
    db.academicSession.findMany({ orderBy: { sessionName: "desc" } }),
    db.courseAssignment.findMany({
      where: scope,
      include: {
        course: true,
        lecturer: true,
        academicSession: true,
        enrollments: {
          where:
            user.role === "STUDENT"
              ? { studentId: user.student?.id || "_none" }
              : {},
          include: {
            student: { include: { user: { select: { isActive: true } } } },
          },
        },
        classSessions: {
          include: {
            attendance: {
              where:
                user.role === "STUDENT"
                  ? { studentId: user.student?.id || "_none" }
                  : {},
            },
          },
          orderBy: [{ classDate: "desc" }, { sessionNumber: "desc" }],
        },
      },
      orderBy: { course: { courseCode: "asc" } },
    }),
    db.attendanceSettings.findMany(),
    user.role === "ADMIN"
      ? db.auditLog.findMany({
          take: 8,
          orderBy: { timestamp: "desc" },
          include: { actor: { select: { username: true } } },
        })
      : [],
  ]);
  const rows = assignments.flatMap((a) =>
    a.enrollments.map((e) => {
      const heldSessions = a.classSessions.filter(
        (c) =>
          c.status === "FINALIZED" &&
          c.classDate >= new Date(e.enrolledAt.toISOString().slice(0, 10)),
      );
      const attended = heldSessions.filter((c) =>
        c.attendance.some(
          (m) => m.studentId === e.studentId && m.status === "PRESENT",
        ),
      ).length;
      const config = settings.find(
        (s) => s.departmentId === a.course.departmentId,
      );
      const value = percentage(attended, heldSessions.length);
      return {
        id: e.id,
        studentId: e.studentId,
        studentName: e.student.fullName,
        matricNumber: e.student.matricNumber,
        level: e.student.level,
        departmentId: e.student.departmentId,
        assignmentId: a.id,
        courseCode: a.course.courseCode,
        courseTitle: a.course.courseTitle,
        sessionName: a.academicSession.sessionName,
        academicSessionId: a.academicSessionId,
        semester: a.semester,
        lecturer: a.lecturer.fullName,
        held: heldSessions.length,
        attended,
        percentage: value,
        threshold: config?.minimumPercentage ?? 75,
        warningMargin: config?.warningMargin ?? 5,
        status: attendanceStatus(
          value,
          config?.minimumPercentage ?? 75,
          config?.warningMargin ?? 5,
        ),
      };
    }),
  );
  const activeSession = academicSessions.find((s) => s.isActive);
  const activeRows = rows.filter(
    (r) => r.academicSessionId === activeSession?.id,
  );
  const summaries = assignments.map((a) => {
    const rr = rows.filter((r) => r.assignmentId === a.id),
      totals = aggregate(rr);
    return {
      id: a.id,
      courseCode: a.course.courseCode,
      courseTitle: a.course.courseTitle,
      lecturer: a.lecturer.fullName,
      sessionName: a.academicSession.sessionName,
      semester: a.semester,
      students: a.enrollments.length,
      classes: a.classSessions.filter((s) => s.status === "FINALIZED").length,
      percentage: totals.percentage,
    };
  });
  return {
    departments,
    students,
    lecturers,
    courses,
    academicSessions,
    assignments,
    settings,
    recentActivity,
    rows,
    summaries,
    stats: {
      students: students.length,
      lecturers: lecturers.length,
      courses: courses.length,
      activeSession: activeSession?.sessionName || "No active session",
      finalizedClasses: assignments
        .filter((a) => a.academicSessionId === activeSession?.id)
        .reduce(
          (s, a) =>
            s + a.classSessions.filter((c) => c.status === "FINALIZED").length,
          0,
        ),
      belowThreshold: new Set(
        activeRows
          .filter((r) => r.status === "Below Threshold")
          .map((r) => r.studentId),
      ).size,
      ...aggregate(activeRows),
    },
  };
}
export type Overview = Awaited<ReturnType<typeof overview>>;
