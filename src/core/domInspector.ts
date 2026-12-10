import { Locator, Page } from '@playwright/test';
import { DomCandidate, DomElementProfile } from '../types';

/**
 * Extracts a normalized element profile from a resolved Playwright Locator.
 */
export async function captureElementProfile(
  locator: Locator
): Promise<DomElementProfile | null> {
  try {
    return await locator.first().evaluate((el) => {
      const attrs: Record<string, string> = {};
      for (const attr of Array.from(el.attributes)) {
        attrs[attr.name] = attr.value;
      }

      return {
        tag: el.tagName.toLowerCase(),
        text: (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 120),
        role: el.getAttribute('role') ?? undefined,
        ariaLabel: el.getAttribute('aria-label') ?? undefined,
        dataTestId: el.getAttribute('data-testid') ?? undefined,
        id: el.id || undefined,
        name: el.getAttribute('name') ?? undefined,
        placeholder: el.getAttribute('placeholder') ?? undefined,
        classes: Array.from(el.classList),
        parentTag: el.parentElement?.tagName.toLowerCase(),
        attributes: attrs,
      };
    });
  } catch {
    return null;
  }
}

/**
 * Collects interactive DOM elements on the page along with a stable candidate selector.
 */
export async function collectDomCandidates(
  page: Page
): Promise<DomCandidate[]> {
  return await page.evaluate(() => {
    const selector =
      'button, a, input, select, textarea, [role="button"], [role="textbox"], [role="link"], [data-testid]';
    const elements = Array.from(document.querySelectorAll(selector));

    const buildSelector = (el: Element): string => {
      const testId = el.getAttribute('data-testid');
      if (testId) {
        return `[data-testid="${CSS.escape(testId)}"]`;
      }
      if (el.id) {
        return `#${CSS.escape(el.id)}`;
      }
      const ariaLabel = el.getAttribute('aria-label');
      if (ariaLabel) {
        return `${el.tagName.toLowerCase()}[aria-label="${CSS.escape(ariaLabel)}"]`;
      }
      const name = el.getAttribute('name');
      if (name) {
        return `${el.tagName.toLowerCase()}[name="${CSS.escape(name)}"]`;
      }
      const classes = Array.from(el.classList)
        .slice(0, 2)
        .map((c) => `.${CSS.escape(c)}`)
        .join('');
      if (classes) {
        return `${el.tagName.toLowerCase()}${classes}`;
      }
      const text = (el.textContent ?? '').trim();
      if (text) {
        return `${el.tagName.toLowerCase()}:has-text("${text.replace(/"/g, '\\"')}")`;
      }
      return el.tagName.toLowerCase();
    };

    return elements.map((el) => {
      const attrs: Record<string, string> = {};
      for (const attr of Array.from(el.attributes)) {
        attrs[attr.name] = attr.value;
      }

      return {
        tag: el.tagName.toLowerCase(),
        text: (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 120),
        role: el.getAttribute('role') ?? undefined,
        ariaLabel: el.getAttribute('aria-label') ?? undefined,
        dataTestId: el.getAttribute('data-testid') ?? undefined,
        id: el.id || undefined,
        name: el.getAttribute('name') ?? undefined,
        placeholder: el.getAttribute('placeholder') ?? undefined,
        classes: Array.from(el.classList),
        parentTag: el.parentElement?.tagName.toLowerCase(),
        attributes: attrs,
        suggestedLocator: buildSelector(el),
      };
    });
  });
}
