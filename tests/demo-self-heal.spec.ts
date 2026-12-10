import { test, expect } from '../fixtures/healingFixture';
import { HealingRequest, ModelProvider } from '../src/types';

test.describe('Self-Healing Automation Agent Demo', () => {
  test('Tier 1: heals broken input selector using ARIA role fallback', async ({
    page,
    heal,
  }) => {
    // Simulates a UI refactor where #legacy-email-input was renamed to #email-v2
    await page.setContent(`
      <main>
        <h1>Sign In</h1>
        <label for="email-v2">Email Address</label>
        <input id="email-v2" type="email" placeholder="name@company.de" />
        <button id="login-btn" type="button" onclick="document.getElementById('status').textContent='Signed in'">
          Continue
        </button>
        <p id="status"></p>
      </main>
    `);

    const emailInput = heal('login.email', '#legacy-email-input', {
      role: { role: 'textbox', name: 'Email Address' },
      timeoutMs: 800,
    });

    await emailInput.fill('hindu@example.de');
    await page.locator('#login-btn').click();

    await expect(page.locator('#email-v2')).toHaveValue('hindu@example.de');
    await expect(page.locator('#status')).toHaveText('Signed in');
  });

  test('Tier 2: heals refactored checkout button using DOM fingerprint similarity', async ({
    page,
    heal,
  }) => {
    // Run 1 (healthy baseline): primary selector works and saves fingerprint
    await page.setContent(`
      <form id="checkout-form">
        <button id="submit-order-btn" type="submit" data-action="checkout" class="btn primary">
          Submit Order
        </button>
        <p id="order-status"></p>
      </form>
      <script>
        document.getElementById('checkout-form').addEventListener('submit', (e) => {
          e.preventDefault();
          document.getElementById('order-status').textContent = 'Order Confirmed';
        });
      </script>
    `);

    const submitButton = heal('checkout.submit', '#submit-order-btn', {
      timeoutMs: 800,
    });
    await submitButton.click();
    await expect(page.locator('#order-status')).toHaveText('Order Confirmed');

    // Run 2 (UI refactor): #submit-order-btn is removed and wrapped in a div with a new class,
    // while tag, text, parent form structure, and data-action remain intact.
    await page.setContent(`
      <form id="checkout-form">
        <div class="cta-wrapper">
          <button type="submit" data-action="checkout" class="btn cta-v2">
            Submit Order
          </button>
        </div>
        <p id="order-status"></p>
      </form>
      <script>
        document.getElementById('checkout-form').addEventListener('submit', (e) => {
          e.preventDefault();
          document.getElementById('order-status').textContent = 'Order Confirmed v2';
        });
      </script>
    `);

    await submitButton.click();
    await expect(page.locator('#order-status')).toHaveText('Order Confirmed v2');
  });

  test.describe('Tier 3: heals using pluggable ModelProvider + ariaSnapshot', () => {
    const stubLlmProvider: ModelProvider = {
      name: 'stub-llm-demo',
      async suggestLocator(request: HealingRequest) {
        // Demonstrates that Tier 3 receives the live Playwright ariaSnapshot()
        if (request.ariaSnapshot.includes('Complete Purchase')) {
          return {
            locator: '[data-testid="pay-now-v3"]',
            confidence: 0.94,
            reason: 'Matched button "Complete Purchase" from live ARIA snapshot',
          };
        }
        return null;
      },
    };

    test.use({ healerProvider: stubLlmProvider });

    test('recovers when selector and text shift via ARIA snapshot analysis', async ({
      page,
      heal,
    }) => {
      await page.setContent(`
        <section>
          <h2>Payment</h2>
          <button data-testid="pay-now-v3" onclick="document.getElementById('pay-msg').textContent='Paid'">
            Complete Purchase
          </button>
          <p id="pay-msg"></p>
        </section>
      `);

      const payButton = heal('payment.complete', '#old-pay-btn', {
        intent: 'Click the button to finish payment',
        timeoutMs: 600,
      });

      await payButton.click();
      await expect(page.locator('#pay-msg')).toHaveText('Paid');
    });
  });
});
