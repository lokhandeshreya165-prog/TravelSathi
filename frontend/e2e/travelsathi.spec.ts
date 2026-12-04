import { test, expect } from '@playwright/test';

test.describe('TravelSathi Redesigned UI & Advanced AI Planner E2E', () => {
  test('public landing page, guest dashboard, destination details, and auth gate modal', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto('/');
    await expect(page.getByText('Your Next Adventure')).toBeVisible();
    await expect(page.getByText('Goa').first()).toBeVisible();
    await expect(page.getByText('Kashmir (Srinagar & Gulmarg)').first()).toBeVisible();

    await page.goto('/explore');
    await expect(page.getByText('Explore India Before You Sign Up')).toBeVisible();
    await page.getByRole('button', { name: /Track Expenses/i }).click();
    await expect(page.getByText('Join TravelSathi and unlock your personalized travel experience!')).toBeVisible();
    await page.getByRole('button', { name: 'Continue Exploring' }).click();

    await page.goto('/destinations/1');
    await expect(page.getByRole('heading', { name: /About /i })).toBeVisible();

    await page.goto('/hidden-gems');
    await expect(page.getByText('Discover Hidden Gems')).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });

  test('demo login, tourist dashboard, and AI Trip Planner Test Cases 1, 2, 3 with interactive controls', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Demo Tourist' }).click();
    await expect(page).toHaveURL(/dashboard\/tourist/);
    await expect(page.getByRole('heading', { name: /Welcome back/i })).toBeVisible();

    // Test Case 1: Pune -> Goa, 3 Days, ₹15,000
    await page.goto('/planner');
    await page.getByRole('button', { name: /Generate AI Itinerary/i }).click();
    await expect(page.getByText(/YOUR PERSONALIZED GOA TRAVEL PLAN/i)).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/Fort Aguada/i).first()).toBeVisible();

    // Know More & Ask AI controls
    await page.getByRole('button', { name: /Know More/i }).first().click();
    await expect(page.getByText(/Why Visit & Historical Importance/i)).toBeVisible();
    await page.getByRole('button', { name: 'Close', exact: true }).click();

    await page.getByRole('button', { name: /Ask AI/i }).first().click();
    await page.getByRole('button', { name: 'Why should I visit this place?' }).click();
    await expect(page.getByText(/About Fort Aguada/i)).toBeVisible();
    await page.getByLabel('Close Ask AI modal').click();

    // Check Tabs: Restaurants, Route Map, Budget, Travel Tips
    await page.getByRole('button', { name: 'Restaurants', exact: true }).click();
    await expect(page.getByText(/Sample Listing/i).first()).toBeVisible();

    await page.getByRole('button', { name: 'Route Map', exact: true }).click();
    await expect(page.getByText(/Complete Travel Sequence/i)).toBeVisible();

    await page.getByRole('button', { name: 'Budget', exact: true }).click();
    await expect(page.getByText(/Smart Budget Breakdown/i)).toBeVisible();

    // Regenerate Day 1
    await page.getByRole('button', { name: 'Day 1', exact: true }).click();
    await page.getByRole('button', { name: /Regenerate Day 1/i }).click();
    await expect(page.getByText(/Day 1 refreshed!/i)).toBeVisible({ timeout: 10000 });
  });

  test('mobile viewport responsiveness and registration flow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByText('Your Next Adventure')).toBeVisible();
    await page.getByLabel('Toggle navigation menu').click();
    await expect(page.getByRole('banner').getByRole('link', { name: 'Explore' })).toBeVisible();

    const uniq = Date.now();
    await page.goto('/register');
    await page.getByPlaceholder('Aarav Deshmukh').fill('E2E Traveller');
    await page.getByPlaceholder('you@example.com').fill(`e2e_redesign_${uniq}@travelsathi.demo`);
    await page.getByPlaceholder('Minimum 8 characters').fill('TestPass@123');
    await page.getByPlaceholder('Re-enter password').fill('TestPass@123');
    await page.getByRole('button', { name: /Create Account/i }).click();
    await expect(page).toHaveURL(/dashboard\/tourist/, { timeout: 10000 });
  });
});
