import "dotenv/config";
import { test, expect } from "@playwright/test";
const routes = {
  admin: [
    "dashboard",
    "students",
    "lecturers",
    "courses",
    "assignments",
    "academic-sessions",
    "enrollments",
    "attendance",
    "threshold",
    "reports",
    "profile",
  ],
  lecturer: [
    "dashboard",
    "courses",
    "record",
    "attendance",
    "reports",
    "profile",
  ],
  student: [
    "dashboard",
    "courses",
    "attendance",
    "history",
    "notices",
    "profile",
  ],
};
for (const [role, sections] of Object.entries(routes))
  test(`${role} pages render without application errors`, async ({ page }) => {
    test.setTimeout(120000);
    await page.goto("/login");
    await page
      .getByLabel("Username", { exact: true })
      .fill(
        role === "admin"
          ? "admin"
          : role === "lecturer"
            ? "lecturer2"
            : "student03",
      );
    await page
      .getByLabel("Password", { exact: true })
      .fill(process.env.SEED_PASSWORD!);
    await page.getByRole("button", { name: "Sign in to your account" }).click();
    await expect(page).toHaveURL(new RegExp(`/${role}/dashboard`));
    for (const section of sections) {
      const response = await page.goto(`/${role}/${section}`);
      expect(response?.status()).toBe(200);
      await expect(page.locator("main h1")).toBeVisible();
      await expect(page.locator(".skeleton")).toHaveCount(0);
      await expect(page.locator(".alert.danger")).toHaveCount(0);
    }
    if (role === "admin") {
      await page.goto("/admin/dashboard");
      await expect(page.locator(".stat-card")).toHaveCount(6);
      await page.screenshot({
        path: ".local/dashboard-desktop.png",
        fullPage: true,
      });
    }
  });
