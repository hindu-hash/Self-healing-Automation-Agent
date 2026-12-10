import { test, expect } from '../fixtures/healingFixture';

const targetUrl = process.env.TARGET_URL?.trim() || 'https://demo.playwright.dev/todomvc';

test.describe('Universal Self-Healing Verification (Any Website)', () => {
  test('adapts dynamically and heals a broken selector on any TARGET_URL', async ({
    page,
    heal,
  }) => {
    await page.goto(targetUrl, { waitUntil: 'domcontentloaded' });

    // Discover a live visible interactive element on whatever site TARGET_URL points to
    const discovered = await page.evaluate(() => {
      const candidates = Array.from(
        document.querySelectorAll('a[href], button, input:not([type="hidden"])')
      );

      for (const el of candidates) {
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) {
          continue;
        }
        const text = (el.textContent ?? '').trim().replace(/\s+/g, ' ');
        const tag = el.tagName.toLowerCase();
        const role =
          el.getAttribute('role') ||
          (tag === 'a' ? 'link' : tag === 'button' ? 'button' : 'textbox');

        // Build a unique CSS selector for verification
        if (el.id) {
          const sel = `#${CSS.escape(el.id)}`;
          if (document.querySelectorAll(sel).length === 1) {
            return { sel, tag, text, role };
          }
        }
        const cls = Array.from(el.classList)
          .slice(0, 2)
          .map((c) => `.${CSS.escape(c)}`)
          .join('');
        if (cls) {
          const sel = `${tag}${cls}`;
          if (document.querySelectorAll(sel).length === 1) {
            return { sel, tag, text, role };
          }
        }
      }
      return null;
    });

    expect(discovered).not.toBeNull();
    if (!discovered) {
      return;
    }

    // Step 1: Capture baseline fingerprint from the live site
    const baseline = heal('universal.liveElement', discovered.sel, {
      intent: `Inspect live ${discovered.tag} element on ${targetUrl}`,
      timeoutMs: 2500,
    });
    const content = await baseline.textContent();
    expect(content).not.toBeNull();

    // Step 2: Break the primary selector deliberately and verify Tier 2 heals it on the live DOM
    const healedControl = heal(
      'universal.liveElement',
      '#intentionally-broken-selector-v99',
      {
        timeoutMs: 1000,
      }
    );
    const healedText = await healedControl.textContent();
    expect(healedText).toBe(content);
  });
});
