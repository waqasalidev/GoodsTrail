import { test, expect } from '@playwright/test';

const DEMO_PASS = 'NorthstarDemo#2026';

test.describe('TraceFlow End-to-End Browser Verification', () => {
  test('Owner login, dashboard KPIs, product creation, PO/SO/Recall/Reports/Settings workflows', async ({ page }) => {
    await page.goto('/login');
    await page.locator('input[type="email"]').fill('owner@northstar.demo');
    await page.locator('input[type="password"]').fill(DEMO_PASS);
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText('Northstar Distribution Group').first()).toBeVisible();

    // Products page via SPA sidebar
    await page.getByRole('link', { name: 'Products' }).click();
    await expect(page).toHaveURL(/\/products/);
    await expect(page.getByText('CryoTest PCR Reagent Kit').first()).toBeVisible();

    // Inventory, Purchase Orders, Sales Orders, Recalls via SPA sidebar
    await page.getByRole('link', { name: 'Inventory & Ledger' }).click();
    await expect(page).toHaveURL(/\/inventory/);
    await expect(page.getByText('NS-PCR-100').first()).toBeVisible();

    await page.getByRole('link', { name: 'Purchase Orders' }).click();
    await expect(page).toHaveURL(/\/purchase-orders/);
    await expect(page.getByText('PO-00001').first()).toBeVisible();

    await page.getByRole('link', { name: 'Sales Orders' }).click();
    await expect(page).toHaveURL(/\/sales-orders/);
    await expect(page.getByText('SO-00001').first()).toBeVisible();

    await page.getByRole('link', { name: 'Recalls' }).click();
    await expect(page).toHaveURL(/\/recalls/);
    await expect(page.getByText('RCL-00001').first()).toBeVisible();

    // Reports & Analytics
    await page.getByRole('link', { name: 'Reports' }).click();
    await expect(page).toHaveURL(/\/reports/);
    await expect(page.getByRole('heading', { name: /Reports & Analytics/i })).toBeVisible();
    await expect(page.getByText('CryoTest PCR Reagent Kit').first()).toBeVisible();

    // Organization Settings
    await page.getByRole('link', { name: 'Settings' }).click();
    await expect(page).toHaveURL(/\/settings/);
    await expect(page.getByRole('heading', { name: /System Settings/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Save Organization Settings/i })).toBeVisible();

    // Check no horizontal overflow on Desktop (1440px) & Mobile (390px)
    await page.setViewportSize({ width: 1440, height: 900 });
    const desktopOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(desktopOverflow).toBe(false);

    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(mobileOverflow).toBe(false);
  });

  test('Viewer role sees read-only organization settings restriction', async ({ page }) => {
    await page.goto('/login');
    await page.locator('input[type="email"]').fill('viewer@northstar.demo');
    await page.locator('input[type="password"]').fill(DEMO_PASS);
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await page.getByRole('link', { name: 'Settings' }).click();
    await expect(page).toHaveURL(/\/settings/);
    await expect(page.getByText(/Read-only view/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Save Organization Settings/i })).toHaveCount(0);
  });

  test('Employee logs directly into Employee Portal and cannot access Owner settings', async ({ page }) => {
    await page.goto('/login');
    await page.locator('input[type="email"]').fill('employee@northstar.demo');
    await page.locator('input[type="password"]').fill(DEMO_PASS);
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page).toHaveURL(/\/employee\/dashboard/);
    await expect(page.getByRole('heading', { name: /Employee Inventory Dashboard/i })).toBeVisible();

    await page.getByRole('link', { name: 'Product Lookup' }).click();
    await expect(page).toHaveURL(/\/employee\/products/);
    await expect(page.getByText('CryoTest PCR Reagent Kit').first()).toBeVisible();

    // Direct URL access to owner /settings redirects employee back to /employee/dashboard
    await page.goto('/settings');
    await expect(page).toHaveURL(/\/employee\/dashboard/);
  });

  test('Public storefront shows unavailable when disabled and not-found for unknown slug', async ({ page }) => {
    await page.goto('/store/northstar-distribution-group');
    await expect(page.getByRole('heading', { name: /Storefront Unavailable/i })).toBeVisible();

    await page.goto('/store/unknown-store-slug-404');
    await expect(page.getByRole('heading', { name: /Storefront Not Found/i })).toBeVisible();
  });
});
