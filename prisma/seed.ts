import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hash } from "@node-rs/argon2";
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
async function main() {
  if (
    process.env.NODE_ENV === "production" ||
    process.env.ALLOW_DEMO_SEED !== "true"
  )
    throw new Error(
      "Demonstration seed requires ALLOW_DEMO_SEED=true and a non-production environment.",
    );
  const password = process.env.SEED_PASSWORD;
  if (!password || password.length < 12)
    throw new Error(
      "Set SEED_PASSWORD to a private password of at least 12 characters.",
    );
  if (await db.user.count())
    throw new Error(
      "Seed only runs on an empty database. Existing records were preserved.",
    );
  const passwordHash = await hash(password);
  await db.$transaction(
    async (tx) => {
      const department = await tx.department.create({
        data: { name: "Computer Science", code: "CSC" },
      });
      const admin = await tx.user.create({
        data: {
          username: "admin",
          passwordHash,
          role: "ADMIN",
          mustChangePassword: false,
        },
      });
      await tx.attendanceSettings.create({
        data: {
          departmentId: department.id,
          minimumPercentage: 75,
          warningMargin: 5,
          updatedBy: admin.id,
        },
      });
      const academic = await tx.academicSession.create({
        data: { sessionName: "2025/2026", isActive: true },
      });
      const lecturers: { id: string; userId: string }[] = [];
      for (let i = 1; i <= 3; i++) {
        const user = await tx.user.create({
          data: {
            username: `lecturer${i}`,
            passwordHash,
            role: "LECTURER",
            mustChangePassword: false,
          },
        });
        lecturers.push(
          await tx.lecturer.create({
            data: {
              userId: user.id,
              staffId: `DEMO-STAFF-00${i}`,
              fullName: [
                "Dr. Demo Amina Bello",
                "Mr. Demo Daniel Okoro",
                "Mrs. Demo Grace Musa",
              ][i - 1],
              departmentId: department.id,
            },
          }),
        );
      }
      const students = [];
      const names = [
        "Amina Yusuf",
        "Chinedu Okafor",
        "Fatima Ibrahim",
        "David Adewale",
        "Zainab Hassan",
        "Samuel Eze",
        "Maryam Ali",
        "Emmanuel John",
        "Hauwa Usman",
        "Joshua Peters",
        "Rukayya Musa",
        "Daniel James",
        "Aisha Sani",
        "Michael Ojo",
        "Safiya Ahmed",
        "Joseph Emeka",
        "Hadiza Bello",
        "Peter Sunday",
        "Khadija Sule",
        "Blessing Nwosu",
      ];
      for (let i = 1; i <= 20; i++) {
        const user = await tx.user.create({
          data: {
            username: `student${String(i).padStart(2, "0")}`,
            passwordHash,
            role: "STUDENT",
            mustChangePassword: false,
          },
        });
        students.push(
          await tx.student.create({
            data: {
              userId: user.id,
              matricNumber: `DEMO/CSC/25/${String(i).padStart(3, "0")}`,
              fullName: `Demo ${names[i - 1]}`,
              level: i <= 10 ? "ND 2" : "HND 2",
              departmentId: department.id,
            },
          }),
        );
      }
      const courses = [
        ["CSC 211", "Computer Programming II"],
        ["CSC 212", "Database Management Systems"],
        ["CSC 213", "Data Structures and Algorithms"],
        ["CSC 214", "Computer Networks"],
      ];
      for (let c = 0; c < courses.length; c++) {
        const course = await tx.course.create({
          data: {
            courseCode: courses[c][0],
            courseTitle: courses[c][1],
            departmentId: department.id,
          },
        });
        const assignment = await tx.courseAssignment.create({
          data: {
            courseId: course.id,
            lecturerId: lecturers[c % 3].id,
            academicSessionId: academic.id,
            semester: "FIRST",
          },
        });
        await tx.enrollment.createMany({
          data: students.map((s) => ({
            studentId: s.id,
            courseAssignmentId: assignment.id,
            enrolledAt: new Date("2025-09-01"),
          })),
        });
        for (let n = 1; n <= 12; n++) {
          const cls = await tx.classSession.create({
            data: {
              courseAssignmentId: assignment.id,
              classDate: new Date(Date.UTC(2025, 8, 7 + n * 7)),
              sessionNumber: 1,
              topic: `${courses[c][1]} — Lesson ${n}`,
              status: "FINALIZED",
              createdBy: lecturers[c % 3].userId,
            },
          });
          await tx.attendance.createMany({
            data: students.map((s, i) => ({
              studentId: s.id,
              classSessionId: cls.id,
              status:
                i < 3
                  ? n <= 4 + i
                    ? ("PRESENT" as const)
                    : ("ABSENT" as const)
                  : n <= 9 + (i % 4)
                    ? ("PRESENT" as const)
                    : ("ABSENT" as const),
              recordedBy: lecturers[c % 3].userId,
            })),
          });
        }
      }
      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: "INITIALIZE_DEMO",
          entityType: "Department",
          entityId: department.id,
          metadata: { fictional: true, students: 20, courses: 4 },
        },
      });
    },
    { timeout: 60000 },
  );
  console.log(
    "Created fictional demonstration data: admin, lecturer1–3, student01–20. Password comes from SEED_PASSWORD in your private .env.",
  );
}
main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
