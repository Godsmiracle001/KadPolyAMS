import "dotenv/config";
import { test, expect } from "@playwright/test";
test("supplied logo loads on login, sidebar, and reports", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/login");
  const logo = page.getByRole("img", {
    name: "Kaduna Polytechnic logo",
    exact: true,
  });
  await expect(logo).toBeVisible();
  await expect
    .poll(() =>
      logo.evaluate(
        (node: HTMLImageElement) => node.complete && node.naturalWidth > 0,
      ),
    )
    .toBe(true);
  await page.screenshot({ path: ".local/logo-login.png" });
  await page.getByLabel("Username", { exact: true }).fill("admin");
  await page
    .getByLabel("Password", { exact: true })
    .fill(process.env.SEED_PASSWORD!);
  await page.getByRole("button", { name: "Sign in to your account" }).click();
  await expect(page).toHaveURL(/admin\/dashboard/);
  await expect(
    page.locator('.sidebar img[alt="Kaduna Polytechnic logo"]'),
  ).toBeVisible();
  await page.goto("/admin/reports");
  await expect(page.locator(".report-brand img")).toBeVisible();
  await expect
    .poll(() =>
      page
        .locator(".report-brand img")
        .evaluate(
          (node: HTMLImageElement) => node.complete && node.naturalWidth > 0,
        ),
    )
    .toBe(true);
  await page.screenshot({ path: ".local/logo-reports.png" });
});
