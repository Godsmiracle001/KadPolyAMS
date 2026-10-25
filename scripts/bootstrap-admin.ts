import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hash } from "@node-rs/argon2";
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
async function main() {
  const password = process.env.ADMIN_INITIAL_PASSWORD,
    username = process.env.ADMIN_INITIAL_USERNAME?.trim().toLowerCase();
  if (!password || password.length < 12 || !username || username.length < 3)
    throw new Error(
      "Provide ADMIN_INITIAL_USERNAME and ADMIN_INITIAL_PASSWORD (12+ characters) through private environment variables.",
    );
  if (await db.user.count())
    throw new Error(
      "Bootstrap requires an empty database. No existing records were changed.",
    );
  await db.$transaction(async (tx) => {
    const department = await tx.department.create({
      data: { name: "Computer Science", code: "CSC" },
    });
    const admin = await tx.user.create({
      data: {
        username,
        passwordHash: await hash(password),
        role: "ADMIN",
        mustChangePassword: true,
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
    await tx.auditLog.create({
      data: {
        actorId: admin.id,
        action: "BOOTSTRAP_ADMIN",
        entityType: "Department",
        entityId: department.id,
      },
    });
  });
  console.log(
    "Administrator initialized. Sign in and change the temporary password. Remove bootstrap secrets from the environment.",
  );
}
main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
