import { expect, test } from "@playwright/test";

test("home page shows the student feed", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
