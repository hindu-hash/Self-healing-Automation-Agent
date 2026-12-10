import { test, expect } from '../fixtures/healingFixture';

const LIVE_DEMO_URL = 'https://demo.playwright.dev/todomvc';

test.describe('Live Website Self-Healing Demo (Playwright TodoMVC)', () => {
  test('heals broken selectors against the live TodoMVC web app', async ({
    page,
    heal,
  }) => {
    await page.goto(LIVE_DEMO_URL);

    // Step 1: Healthy primary locator runs first and records live DOM fingerprint
    const healthyInput = heal('todomvc.newTodo', '.new-todo', {
      intent: 'New todo text input',
      timeoutMs: 2500,
    });
    await healthyInput.fill('Inspect baseline DOM fingerprint');
    await page.keyboard.press('Enter');

    await expect(page.getByText('Inspect baseline DOM fingerprint')).toBeVisible();

    // Step 2: Simulate a broken ID selector -> Tier 1 heals via ARIA role on the live page
    const tier1Input = heal('todomvc.newTodo.tier1', '#legacy-todo-input', {
      role: { role: 'textbox', name: 'What needs to be done?' },
      timeoutMs: 1000,
    });
    await tier1Input.fill('Healed via Tier 1 ARIA role');
    await page.keyboard.press('Enter');

    await expect(page.getByText('Healed via Tier 1 ARIA role')).toBeVisible();

    // Step 3: Simulate a broken selector without backups/role -> Tier 2 heals using
    // the live DOM fingerprint captured in Step 1 on demo.playwright.dev
    const tier2Input = heal('todomvc.newTodo', '#renamed-todo-field-v2', {
      timeoutMs: 1000,
    });
    await tier2Input.fill('Healed via Tier 2 DOM fingerprint');
    await page.keyboard.press('Enter');

    await expect(page.getByText('Healed via Tier 2 DOM fingerprint')).toBeVisible();
    await expect(page.locator('.todo-list li')).toHaveCount(3);
  });
});
