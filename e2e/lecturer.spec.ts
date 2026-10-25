import "dotenv/config";
import { test, expect } from "@playwright/test";
test("lecturer creates, reviews and finalizes a full register", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("Username", { exact: true }).fill("lecturer1");
  await page
    .getByLabel("Password", { exact: true })
    .fill(process.env.SEED_PASSWORD!);
  await page.getByRole("button", { name: "Sign in to your account" }).click();
  await expect(page).toHaveURL(/lecturer\/dashboard/);
  await page
    .getByRole("link", { name: "Record attendance", exact: true })
    .click();
  const offering = page.getByRole("combobox", {
    name: "Course offering",
    exact: true,
  });
  await expect(offering.locator("option").first()).toBeAttached();
  const label = await offering
    .locator("option")
    .filter({ hasText: "CSC 211" })
    .first()
    .textContent();
  await offering.selectOption({ label: label! });
  await page.getByText("+ Create a new class session", { exact: true }).click();
  await page
    .getByLabel("Class date", { exact: true })
    .fill(new Date().toISOString().slice(0, 10));
  await page
    .getByLabel("Session number", { exact: true })
    .fill(String(2 + Math.floor(Math.random() * 98)));
  const topic = `Browser verification ${Date.now()}`;
  await page.getByLabel("Topic", { exact: true }).fill(topic);
  await page
    .getByRole("button", { name: "Create class session", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "2. Mark attendance" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Mark all present", exact: true })
    .click();
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.getByRole("status")).toBeVisible();
  await page
    .getByRole("button", { name: "Review register", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "2. Review your register" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Finalize attendance", exact: true })
    .click();
  await expect(
    page.locator(".panel .badge").filter({ hasText: "FINALIZED" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Finalize attendance", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("link", { name: "Attendance history", exact: true })
    .click();
  await expect(page).toHaveURL(/lecturer\/attendance/);
  await expect(
    page.getByRole("heading", {
      name: "Class attendance history",
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("textbox", { name: "Search records" }).fill(topic);
  await expect(page.locator("tbody tr:visible")).toHaveCount(1);
  await expect(page.locator("tbody tr:visible")).toContainText("FINALIZED");
});
test("mobile navigation and dashboard fit the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("Username", { exact: true }).fill("student02");
  await page
    .getByLabel("Password", { exact: true })
    .fill(process.env.SEED_PASSWORD!);
  await page.getByRole("button", { name: "Sign in to your account" }).click();
  await expect(page).toHaveURL(/student\/dashboard/);
  await expect(
    page.getByRole("heading", { name: "My attendance overview" }),
  ).toBeVisible();
  await expect(page.locator(".skeleton")).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Toggle sidebar" }).click();
  await page.getByRole("link", { name: "Notices", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Academic notices" }),
  ).toBeVisible();
});
