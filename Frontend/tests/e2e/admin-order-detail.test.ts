import { test, expect } from "@playwright/test";

// Mock the staff session so the admin layout lets the order detail render.
async function mockStaffSession(page: import("@playwright/test").Page) {
  await page.route("**/api/v1/auth/me", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        user: {
          id: "staff-user-1",
          email: "staff@yourmate.test",
          firstName: "Staff",
          lastName: "Member",
          role: "ADMIN",
          mfaEnabled: false,
        },
      }),
    });
  });
}

test("Admin Order Detail page loads and renders status logs", async ({ page }) => {
  await mockStaffSession(page);
  // Mock the API response with statusLogs data
  const mockOrderDetail = {
    id: "10000000-0000-4000-8000-000000000001",
    orderNumber: "ORD-00123",
    status: "processing",
    shippingMethod: "standard",
    subtotalCents: 7900,
    shippingCents: 500,
    totalCents: 8400,
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T14:30:00.000Z",
    guestEmail: null,
    address: {
      fullName: "Test User",
      line1: "123 Test Street",
      line2: null,
      city: "Testville",
      state: "TS",
      postalCode: "12345",
      country: "US",
      phone: null,
    },
    items: [
      {
        variantId: "var-001",
        productName: "Test Product",
        sku: "TP-001",
        quantity: 2,
        unitPriceCents: 3950,
        totalCents: 7900,
      },
    ],
    statusHistory: [],
    statusLogs: [
      {
        id: "log-001",
        date: "2026-12-10",
        time: "10:00",
        action: "order_created",
        note: "Order placed by customer",
        status: "pending",
        total: 8400,
        paymentStatus: "pending",
        createdAt: "2026-12-10T10:00:00.000Z",
        user: {
          id: "user-001",
          firstName: "System",
          lastName: "",
          email: "system@yourmate.com",
        },
      },
      {
        id: "log-002",
        date: "2026-12-10",
        time: "10:05",
        action: "Shipping edited",
        note: "Shipping Status: pending → processing",
        status: "processing",
        total: 8400,
        paymentStatus: "pending",
        createdAt: "2026-12-10T10:05:00.000Z",
        user: {
          id: "user-002",
          firstName: "Staff",
          lastName: "Member",
          email: "staff@yourmate.com",
        },
      },
    ],
  };

  // Mock the API endpoint
  await page.route("**/api/v1/admin/staff/orders/**", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mockOrderDetail),
      });
    } else {
      await route.continue();
    }
  });

  await page.goto("/admin/orders/ORD-00123");

  // Wait for the page to load
  await page.waitForResponse(
    (resp) => resp.url().includes("/api/v1/admin/staff/orders/ORD-00123") && resp.status() === 200,
    { timeout: 10000 }
  );

  // Check that the order number is displayed
  await expect(page.locator("text=ORD-00123")).toBeVisible();

  // Check that Status History section is visible and full-width
  await expect(page.locator("h2:text('Status History')")).toBeVisible();

  // The status history section must span the full content width (issue 1).
  const statusSection = page.locator("section:has(h2:text('Status History'))");
  const container = page.locator("main#admin-content");
  const sectionBox = await statusSection.boundingBox();
  const containerBox = await container.boundingBox();
  expect(sectionBox).not.toBeNull();
  expect(containerBox).not.toBeNull();
  // Allow a 2px tolerance: the section sits inside the padded container.
  expect(Math.abs((sectionBox!.width) - (containerBox!.width - 48))).toBeLessThan(3);

  // Check the table structure
  const statusTable = statusSection.locator("table");
  await expect(statusTable).toBeVisible();

  // Check table headers
  const headers = statusTable.locator("th");
  await expect(headers).toHaveCount(6);
  await expect(headers.nth(0)).toContainText("Time");
  await expect(headers.nth(1)).toContainText("Action");
  await expect(headers.nth(2)).toContainText("By whom");
  await expect(headers.nth(3)).toContainText("Reason");
  await expect(headers.nth(4)).toContainText("Previous (with price)");
  await expect(headers.nth(5)).toContainText("Current (with price)");

  // Check that rows are rendered
  const rows = statusTable.locator("tr");
  await expect(rows).toHaveCount(3); // header + 2 logs

  // Check row data
  await expect(rows.nth(1).locator("td")).toHaveCount(6);
  await expect(rows.nth(1).locator("td").nth(0)).toContainText("10:00");
  await expect(rows.nth(1).locator("td").nth(1)).toContainText("order_created");
  await expect(rows.nth(1).locator("td").nth(2)).toContainText("System");
  await expect(rows.nth(1).locator("td").nth(3)).toContainText("Order placed by customer");
  await expect(rows.nth(1).locator("td").nth(4)).toContainText("—");
  await expect(rows.nth(1).locator("td").nth(5)).toContainText("Pending $84.00");

  await expect(rows.nth(2).locator("td")).toHaveCount(6);
  await expect(rows.nth(2).locator("td").nth(0)).toContainText("10:05");
  await expect(rows.nth(2).locator("td").nth(1)).toContainText("Shipping edited");
  await expect(rows.nth(2).locator("td").nth(2)).toContainText("Staff Member");
  await expect(rows.nth(2).locator("td").nth(3)).toContainText("Shipping Status: pending → processing");
  await expect(rows.nth(2).locator("td").nth(4)).toContainText("Pending $84.00");
  await expect(rows.nth(2).locator("td").nth(5)).toContainText("Processing $84.00");
});

test("Admin Order Detail error boundary triggers on API failure", async ({ page }) => {
  await mockStaffSession(page);

  // Mock the API to return 404
  await page.route("**/api/v1/admin/staff/orders/INVALID-ORDER", async (route) => {
    await route.fulfill({
      status: 404,
      contentType: "application/json",
      body: JSON.stringify({ message: "Order not found" }),
    });
  });

  await page.goto("/admin/orders/INVALID-ORDER");

  // Wait for the page to load and show the production-grade error boundary
  await expect(page.locator(".rounded-2xl.border.border-border.bg-card.p-6.max-w-md.mx-auto")).toBeVisible({ timeout: 8000 });

  // Check error detail is shown (falls back to the generic message)
  await expect(page.locator(".text-destructive")).toBeVisible();

  // Check Error ID is present
  await expect(page.locator(".monospace")).toBeVisible();

  // Check Retry button is present
  await expect(page.locator("button:has-text('Retry')")).toBeVisible();

  // Click retry and verify it re-fetches
  await page.click("button:has-text('Retry')");

  // Should show loading state or redirect
  await page.waitForResponse(
    (resp) => resp.url().includes("/api/v1/admin/staff/orders/INVALID-ORDER"),
    { timeout: 5000 }
  );
});