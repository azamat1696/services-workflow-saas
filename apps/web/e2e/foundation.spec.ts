import { expect, test } from "@playwright/test";

test("shows the foundation page in Turkish and English", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/tr$/);
  await expect(page.getByRole("heading", { name: "ServiceFlow" })).toBeVisible();
  await expect(page.getByText("Müşteri, talep ve taslak iş emri bu sürümde var")).toBeVisible();
  await expect(page.locator("input[type='password']")).toHaveCount(0);

  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.getByText("Customers, requests, and draft jobs are in this release")).toBeVisible();
});

test("web liveness does not require the API", async ({ request }) => {
  const response = await request.get("/health/live");
  expect(response.status()).toBe(200);
  const body = (await response.json()) as { data: { status: string } };
  expect(body.data.status).toBe("ok");
});
