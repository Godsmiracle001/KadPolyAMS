import { z } from "zod";
const name = z.string().trim().min(2).max(120),
  id = z.string().min(1).max(100);
export const password = z
  .string()
  .min(12, "Use at least 12 characters.")
  .max(128);
export const credentials = z.object({
  username: z.string().trim().toLowerCase().min(1).max(100),
  password: z.string().min(1).max(128),
});
export const studentInput = z.object({
  fullName: name,
  matricNumber: name,
  departmentId: id,
  level: z.enum(["ND 1", "ND 2", "HND 1", "HND 2"]),
  username: z.string().trim().toLowerCase().min(3).max(100),
  password,
});
export const lecturerInput = z.object({
  fullName: name,
  staffId: name,
  departmentId: id,
  username: z.string().trim().toLowerCase().min(3).max(100),
  password,
});
export const courseInput = z.object({
  courseCode: z.string().trim().min(3).max(20),
  courseTitle: name,
  departmentId: id,
});
export const assignmentInput = z.object({
  courseId: id,
  lecturerId: id,
  academicSessionId: id,
  semester: z.enum(["FIRST", "SECOND"]),
});
export const sessionInput = z.object({
  sessionName: z
    .string()
    .regex(/^\d{4}\/\d{4}$/)
    .refine(
      (v) => Number(v.slice(5)) === Number(v.slice(0, 4)) + 1,
      "Use consecutive years.",
    ),
  isActive: z.boolean(),
});
export const enrollmentInput = z.object({
  studentId: id,
  courseAssignmentId: id,
});
export const settingsInput = z
  .object({
    departmentId: id,
    minimumPercentage: z.number().min(1).max(100),
    warningMargin: z.number().min(0).max(100),
  })
  .refine(
    (v) => v.minimumPercentage + v.warningMargin <= 100,
    "Threshold plus warning margin must not exceed 100.",
  );
export const classInput = z.object({
  courseAssignmentId: id,
  classDate: z.iso.date(),
  sessionNumber: z.number().int().min(1).max(100),
  topic: name,
});
export const marksInput = z.object({
  marks: z
    .array(z.object({ studentId: id, status: z.enum(["PRESENT", "ABSENT"]) }))
    .max(5000),
});
