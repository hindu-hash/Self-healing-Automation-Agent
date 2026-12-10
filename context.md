# Universal Self-Healing Playwright CLI Context

> **Scope:** Works with **any** web application or URL (not tied to a single site).
> **Automation Stack:** Playwright + TypeScript (`self-healing-playwright`)
> **Mode:** Internal Playwright CLI workflow (no external MCP server required)

---

## 1. Point the Agent at Any Website

Set `TARGET_URL` in `.env` or pass it directly in your terminal before running Playwright:

```powershell
# Run against any web application URL
$env:TARGET_URL="https://your-app.example.com"; npx playwright test

# Or run the universal self-healing spec alone
$env:TARGET_URL="https://your-app.example.com"; npx playwright test tests/universal-self-heal.spec.ts
```

---

## 2. Internal Playwright CLI Commands (Any Web App)

Use Playwright's built-in CLI from the VS Code terminal to explore, record, debug, and heal tests on any website:

```powershell
# Explore & record locators on any website
npx playwright codegen https://your-app.example.com

# Run the full test suite (all tests)
npx playwright test

# Run in headed browser mode to watch self-healing live
npx playwright test --headed

# Open interactive Playwright UI mode
npx playwright test --ui

# Pause & attach CLI debugging on a failing step
npx playwright test --debug=cli

# View the latest HTML test report
npx playwright show-report
```

---

## 3. How Runtime Self-Healing Works on Any Website

`SelfHealingLocator` ([`src/core/selfHealingLocator.ts`](src/core/selfHealingLocator.ts)) does **not** require a pre-written site file—it adapts dynamically to any web page at runtime:

1. **Healthy Run (Baseline):** When a primary locator works, [`domInspector.ts`](src/core/domInspector.ts) captures the live element's `tag`, `text`, `role`, `ariaLabel`, `placeholder`, `name`, `dataTestId`, attributes, and `parentTag`, storing them in `.data/fingerprints.json`.
2. **Tier 1 (Deterministic):** On timeout, checks optional `backups` selectors and `page.getByRole(...)`.
3. **Tier 2 (Live DOM Similarity):** Scans interactive nodes on the current page and scores candidates against the stored fingerprint via [`similarityEngine.ts`](src/core/similarityEngine.ts) (requiring confidence `>= 0.85` and unique match `count() === 1`).
4. **Tier 3 (Pluggable AI + `ariaSnapshot()`):** If Tiers 1 and 2 miss, captures `page.locator('body').ariaSnapshot()` and asks the configured `ModelProvider` (**Gemini**, **OpenAI**, **local Ollama**, or **none**) for a replacement selector, validating `count() === 1` before acting.
5. **Safe Review Diffs:** Logs confidence scores and writes reviewable selector diffs to `.data/healing-reports/latest-repair-patches.md` instead of mutating test files silently.

---

## 4. Writing Self-Healing Tests for Any New App

```typescript
import { test, expect } from '../fixtures/healingFixture';

test('works on any target website', async ({ page, heal }) => {
  const url = process.env.TARGET_URL || 'https://example.com';
  await page.goto(url);

  const primaryAction = heal('app.primaryButton', '#old-submit-btn', {
    role: { role: 'button', name: 'Submit' },
    backups: ['button[type="submit"]'],
    intent: 'Primary form submit button',
  });

  await primaryAction.click();
});
```

### Universal Guardrails
- **Unique `elementKey` per control:** Name keys by screen and control (e.g., `login.email`, `checkout.submit`) so fingerprints never collide across pages.
- **Keep `.env` out of Git:** Never commit `.env`; `.gitignore` excludes `.env` and `.env.*` (while keeping `.env.example`).
- **Review patches before committing:** Inspect `.data/healing-reports/latest-repair-patches.md` in VS Code Source Control before updating primary selectors.
