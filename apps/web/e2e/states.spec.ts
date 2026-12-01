import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("shell gallery has no axe violations", async ({ page }) => {
  await page.goto("/patterns/shell");
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});

test("states gallery has no axe violations", async ({ page }) => {
  await page.goto("/patterns/states");
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});

test("states gallery opens and closes Inkfish AI", async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem("inkfish.dock.open"));
  await page.goto("/patterns/states");
  await expect(page.getByRole("navigation", { name: "Main" })).toContainText("Daily logs");
  const open = page.getByRole("button", { name: "Ask Inkfish AI" });
  await open.click();
  const dialog = page.getByRole("dialog", { name: "Inkfish AI" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
});

test("states gallery shows the pattern heading and a tab panel", async ({ page }) => {
  await page.goto("/patterns/states");
  await expect(page.getByRole("heading", { level: 1, name: "Empty, loading and error states" })).toBeVisible();
  await page.getByRole("tab", { name: "This week" }).click();
  await expect(page.getByText("This week's records.")).toBeVisible();
});
