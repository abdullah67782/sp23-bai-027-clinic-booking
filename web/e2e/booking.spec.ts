import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, username: string, path: string) {
  await page.goto(path);
  await expect(page).toHaveURL(/\/login/); // the proxy redirects visitors who are not logged in
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill("pass1234");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${path}$`));
}

const list = (page: Page) => page.getByRole("list", { name: "Your appointments" });

test("student1 books a slot and sees it in the list", async ({ page }) => {
  await login(page, "student1", "/dashboard");
  const free = page.locator("#slot option:not([value='']):not(:has-text('(taken)'))").first();
  const slotId = (await free.getAttribute("value"))!;

  await page.getByLabel("Clinic slot").selectOption(slotId);
  const answer = page.waitForResponse((r) => r.url().endsWith("/api/bookings") && r.request().method() === "POST");
  await page.getByRole("button", { name: "Book appointment" }).click();
  expect((await answer).status()).toBe(201);

  await page.reload(); // after a reload the list can only come from the API
  await expect(list(page).locator(`[data-slot-id="${slotId}"]`)).toContainText("pending");
});

test("a taken slot shows the API message and the optimistic entry is rolled back", async ({ page }) => {
  await login(page, "student1", "/dashboard");
  const taken = page.locator("#slot option:has-text('(taken)')").first();
  await page.getByLabel("Clinic slot").selectOption((await taken.getAttribute("value"))!);
  await expect(list(page)).toBeVisible();
  const before = await list(page).getByRole("listitem").count();

  // hold the request back so the optimistic entry can be seen
  await page.route("**/api/bookings", async (route) => {
    if (route.request().method() === "POST") await new Promise((r) => setTimeout(r, 800));
    await route.continue();
  });
  await page.getByRole("button", { name: "Book appointment" }).click();
  await expect(list(page).getByRole("listitem")).toHaveCount(before + 1);

  await expect(page.locator("#slot-error")).toHaveText("This clinic slot is already booked.");
  await expect(list(page).getByRole("listitem")).toHaveCount(before);
});

test("a student cannot open the staff page or the staff data", async ({ page }) => {
  await login(page, "student1", "/dashboard");
  expect((await page.goto("/staff"))!.status()).toBe(403);
  expect((await page.request.get("/api/staff/bookings")).status()).toBe(403);
});
