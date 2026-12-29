import { expect, test } from "@playwright/test";
import { DEMO_SHOP, newAccount, register, signIn, untilSeen } from "./accounts";

test("an owner logs in on the main site and out again", async ({ page }) => {
  const account = newAccount();
  await register(page, account);

  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/); // Not for visitors.

  await signIn(page, account.email, "not-the-password", page.getByText("Wrong email or password."));
  // They have no shop yet, so they land in the set-up.
  await signIn(page, account.email, account.password, page.getByRole("heading", { name: "Start with your list" }));

  await untilSeen(page.getByRole("link", { name: "Sign in" }).first(), () =>
    page.getByRole("button", { name: "Sign out" }).click({ timeout: 3000 })
  );
  await page.goto("/start");
  await expect(page).toHaveURL(/\/(login|register)/);
});

test("the same account works for a shopper in a shop", async ({ page }) => {
  const account = newAccount();
  await register(page, account);

  await page.goto(`${DEMO_SHOP}/login?next=/profile`);
  const greeting = page.getByRole("heading", { name: "Hello, Robin" });
  await signIn(page, account.email, account.password, greeting);

  await page.reload();
  await expect(greeting).toBeVisible();

  await untilSeen(page.getByText("Find the Perfect Product for Every Occasion").first(), () =>
    page.getByRole("button", { name: "Sign out" }).click({ timeout: 3000 })
  );
  await page.goto(`${DEMO_SHOP}/profile`);
  await expect(page.getByText("Sign in to see your account")).toBeVisible();
});

test("what someone types before the page has finished loading is kept", async ({ page }) => {
  const account = newAccount();
  await register(page, account);

  // Holds the scripts back, as a slow connection would.
  let release = () => {};
  const typed = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/_next\/static\/.+\.js/, async (route) => {
    await typed;
    await route.continue();
  });

  await page.goto("/login", { waitUntil: "commit" });
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  release();
  await page.waitForLoadState("networkidle");

  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/start/);
});
