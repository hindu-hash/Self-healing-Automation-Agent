import { HealingRequest, ProviderSuggestion } from '../types';

export function buildHealingPrompt(request: HealingRequest): string {
  const fingerprintSummary = request.fingerprint
    ? JSON.stringify({
        tag: request.fingerprint.tag,
        text: request.fingerprint.text,
        role: request.fingerprint.role,
        ariaLabel: request.fingerprint.ariaLabel,
        placeholder: request.fingerprint.placeholder,
        dataTestId: request.fingerprint.dataTestId,
        name: request.fingerprint.name,
      })
    : 'none';

  return [
    'You are a Playwright selector healing assistant.',
    'Given a failed Playwright CSS/attribute selector, the step intent, optional historical metadata, and the current ARIA snapshot, return the single best CSS or Playwright selector string.',
    'Respond strictly with valid JSON matching: {"locator": string, "confidence": number, "reason": string}.',
    'Confidence must be between 0.0 and 1.0. Prefer stable selectors like [data-testid="..."], [aria-label="..."], or CSS/text selectors.',
    `Element key: ${request.elementKey}`,
    `Action: ${request.action}`,
    `Broken locator: ${request.originalLocator}`,
    `Intent: ${request.intent ?? 'not specified'}`,
    `Previous fingerprint: ${fingerprintSummary}`,
    'Current page ARIA snapshot:',
    request.ariaSnapshot.slice(0, 6000),
  ].join('\n');
}

export function parseProviderJson(rawText: string): ProviderSuggestion | null {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');

  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    return null;
  }

  try {
    const parsed = JSON.parse(jsonMatch[0]) as Partial<ProviderSuggestion>;
    if (
      typeof parsed.locator === 'string' &&
      parsed.locator.trim().length > 0 &&
      typeof parsed.confidence === 'number'
    ) {
      return {
        locator: parsed.locator.trim(),
        confidence: Math.max(0, Math.min(1, parsed.confidence)),
        reason:
          typeof parsed.reason === 'string'
            ? parsed.reason
            : 'LLM semantic match',
      };
    }
  } catch {
    return null;
  }

  return null;
}
