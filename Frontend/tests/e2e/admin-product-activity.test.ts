import { test, expect } from "@playwright/test";

// Mock the staff session so the admin layout lets the product page render.
async function mockStaffSession(page: import("@playwright/test").Page) {
  await page.route("**/api/v1/auth/me", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        user: {
          id: "admin-user-1",
          email: "admin@yourmate.test",
          firstName: "Admin",
          lastName: "User",
          role: "ADMIN",
          mfaEnabled: false,
        },
      }),
    });
  });
}

const mockProduct = {
  id: "prod-001",
  name: "Modular Desk Tray",
  slug: "modular-desk-tray",
  description: "An office accessory.",
  status: "ACTIVE",
  categoryId: "cat-1",
  categoryName: "Office",
  brandId: "brand-1",
  brandName: "Modular Goods",
  offerPercent: null,
  offerLabel: null,
  offerEndsAt: null,
  onHand: 7,
  variants: [
    { id: "var-1", sku: "TRAY-1", name: "Slate", priceCents: 2400, isDefault: true, available: 4 },
  ],
  createdAt: "2026-12-10T10:00:00.000Z",
  updatedAt: "2026-12-12T10:00:00.000Z",
};

const mockActivity = {
  items: [
    {
      id: "log-1",
      createdAt: "2026-12-12T10:00:00.000Z",
      action: "catalog.product.update",
      actor: { firstName: "Admin", lastName: "User", email: "admin@yourmate.test" },
      before: { priceCents: 2000, name: "Modular Desk Tray" },
      after: { priceCents: 2400, name: "Modular Desk Tray" },
      note: null,
    },
    {
      id: "log-2",
      createdAt: "2026-12-11T09:00:00.000Z",
      action: "inventory.adjust",
      actor: { firstName: "Admin", lastName: "User", email: "admin@yourmate.test" },
      before: 7,
      after: 10,
      note: "Stock audit restock",
    },
  ],
};

test("Product activity table renders previous/current changes", async ({ page }) => {
  await mockStaffSession(page);

  // Mock the product detail and activity endpoints.
  await page.route("**/api/v1/admin/catalog/products/prod-001", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(mockProduct) });
    } else {
      await route.continue();
    }
  });
  await page.route("**/api/v1/admin/catalog/products/prod-001/activity", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(mockActivity) });
  });
  await page.route("**/api/v1/admin/catalog/warehouses", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ items: [] }) });
  });

  await page.goto("/admin/products/prod-001");
  await page.waitForResponse(
    (resp) => resp.url().includes("/admin/catalog/products/prod-001/activity") && resp.status() === 200,
    { timeout: 10000 },
  );

  // Activity section heading
  await expect(page.locator("h2:text('Activity')")).toBeVisible();

  // The table renders with the same columns as orders.
  const table = page.locator("table");
  await expect(table).toBeVisible();
  const headers = table.locator("th");
  await expect(headers).toHaveCount(6);
  await expect(headers.nth(0)).toContainText("Time");
  await expect(headers.nth(1)).toContainText("Action");
  await expect(headers.nth(2)).toContainText("By whom");
  await expect(headers.nth(3)).toContainText("Reason");
  await expect(headers.nth(4)).toContainText("Previous");
  await expect(headers.nth(5)).toContainText("Current");

  // Two data rows
  const rows = table.locator("tr");
  await expect(rows).toHaveCount(3);

  // Row 1: product update — Previous shows Price $20.00, Current shows Price $24.00
  await expect(rows.nth(1).locator("td").nth(0)).toContainText("Dec 12");
  await expect(rows.nth(1).locator("td").nth(1)).toContainText("product · update");
  await expect(rows.nth(1).locator("td").nth(2)).toContainText("Admin User");
  await expect(rows.nth(1).locator("td").nth(4)).toContainText("Price: $20.00");
  await expect(rows.nth(1).locator("td").nth(5)).toContainText("Price: $24.00");

  // Row 2: inventory — scalar before/after (action prefix stripped by the UI)
  await expect(rows.nth(2).locator("td").nth(1)).toContainText("adjust");
  await expect(rows.nth(2).locator("td").nth(3)).toContainText("Stock audit restock");
  await expect(rows.nth(2).locator("td").nth(4)).toContainText("7");
  await expect(rows.nth(2).locator("td").nth(5)).toContainText("10");
});
