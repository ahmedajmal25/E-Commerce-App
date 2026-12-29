import { expect, test } from "@playwright/test";
import { DEMO_SHOP, untilSeen } from "./accounts";

test.use({ baseURL: DEMO_SHOP });

test("a shopper buys a product without an account", async ({ page }) => {
  await page.goto("/products");
  const name = "Colouring Pencils, pack of 12";
  await page.getByRole("main").getByRole("link", { name }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();

  const cart = page.getByRole("dialog", { name: "Your cart" });
  await untilSeen(cart, () => page.getByRole("button", { name: "Add to cart" }).click({ timeout: 3000 }));
  await expect(cart.getByText(name)).toBeVisible();
  await cart.getByRole("link", { name: "Check out" }).click();

  await page.getByLabel("Email").fill("shopper@example.test");
  await page.getByLabel("Full name").fill("Sam Shopper");
  await page.getByLabel("Street address").fill("1 Main Street");
  await page.getByLabel("Postal code").fill("10115");
  await page.getByLabel("City").fill("Berlin");
  await page.getByRole("radio", { name: /Pay by card/ }).check();
  await page.getByRole("button", { name: "Order with obligation to pay" }).click();

  // Stands in for Stripe's page; no money moves.
  await untilSeen(page.getByRole("heading", { name: "Thank you, your order is confirmed" }), () =>
    page.getByRole("button", { name: "Pay for this order" }).click({ timeout: 3000 })
  );
  await expect(page.getByRole("main").getByText(name).first()).toBeVisible();
  await page.goto("/cart");
  await expect(page.getByText("Your cart is empty")).toBeVisible();
});
