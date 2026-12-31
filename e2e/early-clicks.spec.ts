import { expect, test } from "@playwright/test";
import { DEMO_SHOP, holdScripts } from "./accounts";

const SAMPLE = "Try it with our sample list";

test("a click on the sample list before the page has finished loading is not lost", async ({ page }) => {
  const release = await holdScripts(page);
  await page.goto("/", { waitUntil: "commit" });
  const button = page.getByRole("button", { name: SAMPLE });

  // Clicks as soon as the button takes clicks, and only once.
  const click = button.click();
  await Promise.race([click, page.waitForTimeout(1000)]);
  release();
  await click;
  await expect(page.getByText("sample-products.csv")).toBeVisible();
});

test("nothing moves when the page has finished loading", async ({ page }) => {
  const release = await holdScripts(page);
  await page.goto("/", { waitUntil: "commit" });
  const controls = [
    page.getByRole("button", { name: "Choose a file" }),
    page.getByRole("button", { name: SAMPLE }),
    page.locator("select:has(option[value=de])"),
  ];
  const places = () => Promise.all(controls.map((control) => control.boundingBox()));
  await page.evaluate(() => document.fonts.ready); // The font may still move the text a little.
  const before = await places();
  release();
  for (const control of controls) await expect(control).toBeEnabled();
  await page.waitForLoadState("networkidle");
  expect(await places()).toEqual(before);
});

test("choosing a file before the page has finished loading is not lost", async ({ page }) => {
  const release = await holdScripts(page);
  await page.goto("/", { waitUntil: "commit" });
  const chooser = page.waitForEvent("filechooser");
  const click = page.getByRole("button", { name: "Choose a file" }).click();
  await Promise.race([click, page.waitForTimeout(1000)]);
  release();
  await (await chooser).setFiles("e2e/product-list.csv");
  await expect(page.getByText("product-list.csv")).toBeVisible();
});

test("a click shows at once that it is being worked on", async ({ page }) => {
  let answer = () => {};
  const asked = new Promise<void>((resolve) => (answer = resolve));
  await page.route("**/api/list", async (route) => {
    if (route.request().method() === "GET") await asked;
    await route.continue();
  });
  await page.goto("/");
  await page.getByRole("button", { name: SAMPLE }).click();
  await expect(page.getByText("Working")).toBeAttached();
  answer();
  await expect(page.getByText("sample-products.csv")).toBeVisible();
});

for (const [where, address] of [["main site", ""], ["shop", DEMO_SHOP]]) {
  test(`signing in too early keeps what was typed on the ${where}`, async ({ page }) => {
    const release = await holdScripts(page);
    await page.goto(`${address}/login`, { waitUntil: "commit" });
    await page.getByLabel("Email").fill("robin@example.test");
    await page.getByLabel("Password").fill("not-the-password");
    await page.getByLabel("Password").press("Enter");
    const click = page.getByRole("main").getByRole("button", { name: "Sign in" }).click();
    await Promise.race([click, page.waitForTimeout(1000)]);
    release();
    await click;
    await expect(page.getByText("Wrong email or password.")).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveValue("robin@example.test");
  });

  test(`choosing a language too early is not lost on the ${where}`, async ({ page }) => {
    const release = await holdScripts(page);
    await page.goto(`${address}/`, { waitUntil: "commit" });
    const choose = page.locator("select:has(option[value=de])").selectOption("de");
    await Promise.race([choose, page.waitForTimeout(1000)]);
    release();
    await choose;
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
  });
}
