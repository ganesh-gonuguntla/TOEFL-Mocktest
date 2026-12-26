import { expect, test } from "@playwright/test";

test("guest can start a Reading practice test, refresh mid-question, and review", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("Unofficial practice tool. Not affiliated with or endorsed by ETS.")).toBeVisible();

  await page.getByRole("button", { name: /practice mode/i }).click();
  await page.getByRole("button", { name: /Start Reading Practice/i }).click();

  await page.waitForURL(/\/attempt\//);
  await expect(page.getByRole("heading", { name: /Equipment & Audio Check/i })).toBeVisible();

  await page.getByRole("button", { name: /Continue to Directions/i }).click();
  await expect(page.getByRole("heading", { name: /Reading Section Directions/i })).toBeVisible();

  await page.getByRole("button", { name: /Begin/i }).click();
  await expect(page.getByText(/Question 1 of/)).toBeVisible();

  // Refresh mid-question must resume the exact active question with live timer
  await page.reload();
  await expect(page.getByText(/Question 1 of/)).toBeVisible();

  // Review modal works inside Reading module
  await page.getByRole("button", { name: "Review" }).click();
  await expect(page.getByRole("heading", { name: /Review Questions/i })).toBeVisible();
});
