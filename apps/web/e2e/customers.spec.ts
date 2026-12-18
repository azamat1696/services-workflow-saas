import { expect, test } from "@playwright/test";

test("a signed-in owner turns a customer request into a draft job", async ({ page }) => {
  const name = `E2E ${Date.now()}`;
  const code = `e2e${Date.now().toString().slice(-6)}`;
  await page.goto("/tr/login");
  await page.locator("input[type=email]").fill("owner.a@demo.serviceflow.test");
  await page.locator("input[type=password]").fill("local-only-demo-password");
  await page.getByRole("button", { name: "Giriş" }).click();
  await expect(page).toHaveURL(/\/tr\/settings$/);

  await page.goto("/tr/customers");
  await page.locator("input").fill(name);
  await page.getByRole("button", { name: "Ekle" }).click();
  await page.getByRole("link", { name }).click();
  await page.getByRole("button", { name: "Müşteriyi yükle" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();

  await page.getByPlaceholder("Adres").fill("Bağdat Caddesi 1");
  await page.getByPlaceholder("Şehir").fill("İstanbul");
  await page.getByRole("button", { name: "Adres ekle" }).click();
  await expect(page.getByText("Bağdat Caddesi 1, İstanbul")).toBeVisible();

  await page.getByPlaceholder("Servis adı").fill("E2E bakım");
  await page.getByPlaceholder("kod").fill(code);
  await page.getByRole("button", { name: "Servis türü ekle" }).click();
  await expect(page.getByText(`E2E bakım (${code})`)).toBeVisible();

  await page.getByPlaceholder("Arıza").fill("Klima soğutmuyor");
  await page.getByRole("button", { name: "Taslak iş oluştur" }).click();
  await expect(page.getByText(/İş taslağı SF-\d{6} \(DRAFT\)/)).toBeVisible();
});
