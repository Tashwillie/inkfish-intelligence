import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("home page has no axe violations", async ({ page }) => {
  await page.goto("/");
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});

test("home page uses the design type and page ground", async ({ page }) => {
  await page.goto("/");
  const styles = await page.evaluate(() => {
    const body = getComputedStyle(document.body);
    const heading = getComputedStyle(document.querySelector("h1")!);
    return {
      font: body.fontFamily,
      size: body.fontSize,
      headingSize: heading.fontSize,
      headingWeight: heading.fontWeight,
      headingColor: heading.color,
      ground: body.backgroundImage,
    };
  });

  expect(styles.font).toContain("Helvetica");
  expect(styles.size).toBe("14px");
  expect(styles.headingSize).toBe("30px");
  expect(styles.headingWeight).toBe("700");
  expect(styles.headingColor).toBe("rgb(22, 50, 58)");
  expect(styles.ground).toContain("radial-gradient");
});

test("reduced transparency uses the solid page ground", async ({ page }) => {
  const client = await page.context().newCDPSession(page);
  await client.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
  });
  await page.goto("/");
  const ground = await page.evaluate(() => ({
    color: getComputedStyle(document.body).backgroundColor,
    image: getComputedStyle(document.body).backgroundImage,
  }));

  expect(ground.color).toBe("rgb(237, 243, 245)");
  expect(ground.image).toBe("none");
});
