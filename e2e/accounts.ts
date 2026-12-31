import { expect, type Locator, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

export const DEMO_SHOP = "http://demo.localhost:3100";

/** Different every time, so that tests can run side by side and be repeated. */
export function newAccount() {
  const id = randomUUID().slice(0, 8);
  return { id, email: `robin-${id}@example.test`, password: `violet-harbour-${id}` };
}

/** Makes an account without going through the form, and leaves the browser signed out. */
export async function register(page: Page, account: { email: string; password: string }) {
  const api = page.context().request;
  await api.get("/api/auth/me"); // Hands out the CSRF cookie.
  const { cookies } = await api.storageState();
  const token = cookies.find((cookie) => cookie.name === "csrftoken")?.value ?? "";
  const response = await api.post("/api/auth/register", {
    data: { ...account, first_name: "Robin" },
    headers: { "X-CSRFToken": token, Origin: "http://localhost:3100" },
  });
  expect(response.ok(), await response.text()).toBe(true);
  await page.context().clearCookies();
}

/** Holds the page's scripts back, as a slow connection would, until the returned function is called. */
export async function holdScripts(page: Page) {
  let release = () => {};
  const waited = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/_next\/static\/.+\.js/, async (route) => {
    await waited;
    await route.continue();
  });
  return release;
}

/**
 * A click does nothing until the page's scripts are running, which a test can be
 * too fast for. Like a person would, this tries again until the result shows.
 */
export async function untilSeen(result: Locator, action: () => Promise<unknown>) {
  await expect(async () => {
    if (await result.isVisible()) return;
    await action();
    await expect(result).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 20_000 });
}

export async function signIn(page: Page, email: string, password: string, result: Locator) {
  await untilSeen(result, async () => {
    await page.getByLabel("Email").fill(email, { timeout: 3000 });
    await page.getByLabel("Password").fill(password);
    await page.getByRole("main").getByRole("button", { name: "Sign in" }).click();
  });
}
