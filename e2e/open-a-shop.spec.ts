import { expect, test } from "@playwright/test";
import { newAccount, untilSeen } from "./accounts";

test("an owner uploads a product list and publishes the shop", async ({ page, context }) => {
  const { id, email, password } = newAccount();
  const name = `Corner Shop ${id}`;

  await test.step("sees the list as a shop before signing up", async () => {
    await page.goto("/");
    const preview = page.getByRole("region", { name: "A preview of your shop, made from your list" });
    await untilSeen(preview.getByText("Oak Bookshelf"), async () => {
      const chooser = page.waitForEvent("filechooser", { timeout: 3000 });
      await page.getByRole("button", { name: "Choose a file" }).click();
      await (await chooser).setFiles("e2e/product-list.csv");
    });
    await expect(page.getByText("1 line will be left out")).toBeVisible(); // It has no price.
    await page.getByLabel("What's your shop called?").fill(name);
    await page.getByRole("button", { name: "Keep this shop" }).click();
  });

  await test.step("creates an account", async () => {
    await page.getByLabel("First name").fill("Robin");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Create account" }).click();
  });

  await test.step("makes the shop from the list", async () => {
    await expect(page.getByRole("heading", { name: "Start with your list" })).toBeVisible();
    const shopName = page.getByRole("textbox", { name: "Shop name" });
    await untilSeen(shopName, () =>
      page.getByRole("button", { name: "Continue" }).click({ timeout: 3000 })
    );
    await expect(shopName).toHaveValue(name);
    await expect(page.getByText("This address is free.")).toBeVisible();
    await page.getByRole("button", { name: "Make my shop" }).click();
    await expect(page.getByText("3 products", { exact: true })).toBeVisible();
  });

  await test.step("has to confirm the email address before publishing", async () => {
    const publish = page.getByRole("button", { name: "Publish your shop" });
    await publish.click();
    await expect(page.getByRole("alert").filter({ hasText: /confirm/i })).toBeVisible();

    await page.getByRole("button", { name: "Send the link again" }).click();
    const opened = context.waitForEvent("page");
    await page.getByRole("link", { name: "Open the link" }).click();
    const confirmation = await opened;
    await untilSeen(confirmation.getByText("Your email is confirmed").first(), () =>
      confirmation.getByRole("button", { name: "Confirm email" }).click({ timeout: 3000 })
    );
    await confirmation.close();

    await publish.click();
    await expect(page.getByRole("heading", { name: `${name} is open` })).toBeVisible();
  });

  await test.step("a visitor finds the products at the shop's own address", async () => {
    const address = await page.getByRole("link", { name: "Visit your shop" }).getAttribute("href");
    expect(address).toBe(`http://corner-shop-${id}.localhost:3100`);
    const visitor = await context.browser()!.newContext();
    const shop = await visitor.newPage();
    await shop.goto(`${address}/products`);
    await expect(shop.getByRole("link", { name: "Wool Blanket" }).first()).toBeVisible();
    await expect(shop.getByText("Price to follow")).toHaveCount(0);
    await visitor.close();
  });
});
