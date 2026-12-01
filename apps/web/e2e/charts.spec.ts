import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("charts gallery has no axe violations", async ({ page }) => {
  await page.goto("/patterns/charts");
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});

test("charts gallery prints the gauge and bar values", async ({ page }) => {
  await page.goto("/patterns/charts");
  await expect(page.getByRole("heading", { level: 1, name: "Charts" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Example readiness 72%" })).toHaveAttribute(
    "aria-label",
    "Example readiness 72%",
  );
  await expect(page.getByText("Under 75 is marked Below.")).toBeVisible();
  await expect(page.getByText("Records this week. Completed 9. Expected 10.")).toBeVisible();
});
