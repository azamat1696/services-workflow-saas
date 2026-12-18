import { expect, test } from "@playwright/test";

test("login opens tenant settings and keeps the session", async ({ page }) => {
  await page.goto("/tr/login");
  await page.locator("input[type=email]").fill("owner.a@demo.serviceflow.test");
  await page.locator("input[type=password]").fill("local-only-demo-password");
  await page.getByRole("button", { name: "Giriş" }).click();

  await expect(page).toHaveURL(/\/tr\/settings$/);
  await expect(page.getByRole("heading", { name: "Firma ayarları" })).toBeVisible();

  await page.getByRole("button", { name: "Ayarları yükle" }).click();
  await expect(page.locator("input")).toHaveValue("Demo Klima A");
});
