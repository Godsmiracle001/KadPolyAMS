import { db } from "@/lib/db";
import { ApiError } from "@/lib/auth";
import { assertRegister } from "@/lib/attendance";
import { assignmentScope, type Actor } from "./data";
import type { AttendanceStatus, Prisma } from "@/generated/prisma/client";
export async function saveRegister(
  user: Actor,
  classId: string,
  marks: { studentId: string; status: AttendanceStatus }[],
  finalize: boolean,
) {
  return db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM "ClassSession" WHERE id = ${classId} FOR UPDATE`;
      const cls = await tx.classSession.findFirst({
        where: { id: classId, assignment: assignmentScope(user) },
        include: {
          assignment: {
            include: {
              enrollments: {
                include: {
                  student: {
                    include: { user: { select: { isActive: true } } },
                  },
                },
              },
            },
          },
        },
      });
      if (!cls) throw new ApiError(404, "Class session not found.");
      if (user.role === "STUDENT")
        throw new ApiError(403, "Students cannot record attendance.");
      if (cls.status === "CANCELLED")
        throw new ApiError(409, "This class has been cancelled.");
      const eligible = cls.assignment.enrollments
        .filter(
          (e) =>
            new Date(e.enrolledAt.toISOString().slice(0, 10)) <= cls.classDate,
        )
        .map((e) => e.studentId);
      if (
        new Set(marks.map((m) => m.studentId)).size !== marks.length ||
        marks.some((m) => !eligible.includes(m.studentId))
      )
        throw new ApiError(
          400,
          "The register contains duplicate or unenrolled students.",
        );
      if (finalize) {
        try {
          assertRegister(eligible, marks);
        } catch (e) {
          throw new ApiError(400, (e as Error).message);
        }
      }
      if (cls.status === "FINALIZED") {
        const existing = await tx.attendance.findMany({
          where: { classSessionId: classId },
        });
        if (
          finalize &&
          existing.length === marks.length &&
          existing.every((e) =>
            marks.some(
              (m) => m.studentId === e.studentId && m.status === e.status,
            ),
          )
        )
          return cls;
        throw new ApiError(
          409,
          "Finalized registers require an administrative correction.",
        );
      }
      for (const mark of marks)
        await tx.attendance.upsert({
          where: {
            studentId_classSessionId: {
              studentId: mark.studentId,
              classSessionId: classId,
            },
          },
          create: { ...mark, classSessionId: classId, recordedBy: user.id },
          update: { status: mark.status, recordedBy: user.id },
        });
      const result = await tx.classSession.update({
        where: { id: classId },
        data: { status: finalize ? "FINALIZED" : "DRAFT" },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: finalize ? "FINALIZE_REGISTER" : "SAVE_DRAFT",
          entityType: "ClassSession",
          entityId: classId,
          metadata: { count: marks.length },
        },
      });
      return result;
    },
    { timeout: 30000 },
  );
}
export async function audit(
  actorId: string,
  action: string,
  entityType: string,
  entityId: string,
  metadata?: Prisma.InputJsonValue,
) {
  await db.auditLog.create({
    data: { actorId, action, entityType, entityId, metadata },
  });
}
