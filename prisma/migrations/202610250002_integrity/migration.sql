-- Additional invariants that Prisma schema cannot express.
CREATE UNIQUE INDEX "one_active_academic_session" ON "AcademicSession" ("isActive") WHERE "isActive" = true;
ALTER TABLE "AttendanceSettings" ADD CONSTRAINT "valid_threshold" CHECK ("minimumPercentage" BETWEEN 1 AND 100 AND "warningMargin" >= 0 AND "minimumPercentage" + "warningMargin" <= 100);
ALTER TABLE "ClassSession" ADD CONSTRAINT "positive_session_number" CHECK ("sessionNumber" > 0);

CREATE FUNCTION enforce_profile_role() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE uid text;
BEGIN
  IF TG_TABLE_NAME = 'User' THEN uid := NEW.id; ELSE uid := NEW."userId"; END IF;
  IF EXISTS(SELECT 1 FROM "Student" s JOIN "User" u ON u.id=s."userId" WHERE u.id=uid AND u.role <> 'STUDENT') OR
     EXISTS(SELECT 1 FROM "Lecturer" l JOIN "User" u ON u.id=l."userId" WHERE u.id=uid AND u.role <> 'LECTURER') THEN
    RAISE EXCEPTION 'Profile does not match account role' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE CONSTRAINT TRIGGER "student_role" AFTER INSERT OR UPDATE ON "Student" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION enforce_profile_role();
CREATE CONSTRAINT TRIGGER "lecturer_role" AFTER INSERT OR UPDATE ON "Lecturer" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION enforce_profile_role();
CREATE CONSTRAINT TRIGGER "user_profile_role" AFTER UPDATE ON "User" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION enforce_profile_role();

CREATE FUNCTION enforce_attendance_enrollment() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS(SELECT 1 FROM "ClassSession" c JOIN "Enrollment" e ON e."courseAssignmentId"=c."courseAssignmentId" WHERE c.id=NEW."classSessionId" AND e."studentId"=NEW."studentId" AND e."enrolledAt"::date <= c."classDate") THEN
    RAISE EXCEPTION 'Student was not enrolled for this class' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "attendance_enrollment" BEFORE INSERT OR UPDATE ON "Attendance" FOR EACH ROW EXECUTE FUNCTION enforce_attendance_enrollment();
