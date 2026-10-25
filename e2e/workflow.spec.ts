import "dotenv/config";
import { test, expect } from "@playwright/test";
test("administrator can sign in, browse records, and sign out", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("Username", { exact: true }).fill("admin");
  await page
    .getByLabel("Password", { exact: true })
    .fill(process.env.SEED_PASSWORD!);
  await page.getByRole("button", { name: "Sign in to your account" }).click();
  await expect(page).toHaveURL(/admin\/dashboard/);
  await expect(
    page.getByRole("heading", { name: "Department overview" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Students", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: /Student directory/ }).first(),
  ).toBeVisible();
  await expect(page.locator("tbody tr:visible")).toHaveCount(10);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/login/);
});
test("student sees only their own attendance", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Username", { exact: true }).fill("student01");
  await page
    .getByLabel("Password", { exact: true })
    .fill(process.env.SEED_PASSWORD!);
  await page.getByRole("button", { name: "Sign in to your account" }).click();
  await expect(page).toHaveURL(/student\/dashboard/);
  await page
    .getByRole("link", { name: "My attendance", exact: true })
    .first()
    .click();
  await expect(
    page.getByText("DEMO/CSC/25/001", { exact: false }).first(),
  ).toBeVisible();
  await expect(page.getByText("DEMO/CSC/25/002")).toHaveCount(0);
});
