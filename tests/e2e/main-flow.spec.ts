import { expect, test } from "@playwright/test";

test("pick phone > issue > see price > book a drop-off", async ({ page }) => {
  await page.goto("/");

  // Estimator is the first thing on the page.
  const estimator = page.getByRole("region", { name: "Repair estimator" });
  await expect(estimator).toBeInViewport();

  await estimator.getByRole("button", { name: "Phone" }).click();
  await estimator.getByRole("button", { name: "iPhone" }).click();
  await estimator.getByLabel("Search models").fill("14");
  await estimator.getByRole("button", { name: /iPhone 14/ }).click();

  await estimator.getByText("Cracked or broken screen").click();
  await estimator.getByText("Battery drains fast").click();
  await estimator.getByRole("button", { name: /See estimate for 2 repairs/ }).click();

  // Part quality step: choose Premium screen.
  await estimator.getByRole("radio", { name: /Premium/ }).first().check();
  await estimator.getByRole("button", { name: "See my estimate" }).click();

  const result = page.getByTestId("estimate-result");
  await expect(result).toBeVisible();
  await expect(result.getByTestId("estimate-total")).toHaveText(/^\$\d+/);
  await expect(result).toContainText("Ready in about");
  await expect(result).toContainText("Free tempered glass included");
  await expect(result).toContainText("Estimate only. Final price confirmed after a free diagnostic.");
  await expect(result.getByRole("link", { name: "Text us this quote" })).toHaveAttribute("href", /^sms:.*body=/);
  const total = await result.getByTestId("estimate-total").textContent();

  await result.getByTestId("book-this-repair").click();
  await expect(page).toHaveURL(/\/book\?model=iphone-14/);
  await expect(page.getByText("Walk-ins are always welcome")).toBeVisible();
  await expect(page.getByRole("region", { name: "Your repair" })).toContainText(total!);

  // Pick the first available time on the first bookable day.
  const times = page.getByRole("radiogroup", { name: "Drop-off time" });
  await times.getByRole("radio").and(page.locator(":enabled")).first().click();

  // Validation: bad phone is rejected.
  await page.getByLabel("Name").fill("Test Customer");
  await page.getByLabel("Mobile phone").fill("123");
  await page.getByRole("button", { name: "Book drop-off" }).click();
  await expect(page.getByText("Enter a valid US phone number")).toBeVisible();

  await page.getByLabel("Mobile phone").fill("(214) 867-5309");
  await page.getByRole("button", { name: "Book drop-off" }).click();

  await expect(page).toHaveURL(/\/book\/confirmed\?code=[A-Z0-9]{8}$/);
  await expect(page.getByRole("heading", { name: "You're booked" })).toBeVisible();
  await expect(page.getByText("iPhone 14", { exact: true })).toBeVisible();
  // Phone number never appears in the URL.
  expect(page.url()).not.toContain("8675309");
});

test("model with an unsupported repair and a diagnostic-only repair", async ({ page }) => {
  await page.goto("/estimate?model=iphone-6");
  const estimator = page.getByRole("region", { name: "Repair estimator" });
  await expect(estimator.getByText("Not offered for this model")).toBeVisible();
  await estimator.getByText("Water damage").click();
  await estimator.getByRole("button", { name: "See my estimate" }).click();
  await expect(page.getByTestId("estimate-result")).toContainText("Free diagnostic");
});

test("iPad goes straight from device type to models", async ({ page }) => {
  await page.goto("/estimate");
  await page.getByRole("button", { name: "iPad / Tablet" }).click();
  await expect(page.getByRole("button", { name: /iPad \(10th gen\)/ })).toBeVisible();
});

test("admin creates a ticket, customer tracks it", async ({ page }) => {
  test.skip(!process.env.E2E_ADMIN_PASSWORD, "Set E2E_ADMIN_PASSWORD to run the admin test");
  await page.goto("/admin/login");
  await page.getByLabel("Password").fill(process.env.E2E_ADMIN_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);

  await page.goto("/admin/tickets/new");
  await page.getByLabel("Customer name").fill("Track Tester");
  await page.getByLabel("Mobile phone").fill("972-555-4321");
  await page.getByLabel("Device").fill("Pixel 8");
  await page.getByRole("button", { name: "Create ticket" }).click();
  await expect(page).toHaveURL(/\/admin\/tickets\/\d+/);
  const number = (await page.locator("h1").textContent())!.trim();
  await page.getByLabel("Ready for pickup").check();
  await page.getByRole("button", { name: "Update ticket" }).click();
  await expect(page.getByText("Status updated")).toBeVisible();

  await page.goto("/track");
  await page.getByLabel("Ticket number").fill(number);
  await page.getByLabel("Last 4 digits of your phone").fill("4321");
  await page.getByRole("button", { name: "Check status" }).click();
  await expect(page.getByTestId("track-result")).toContainText("Ready for pickup");
});
