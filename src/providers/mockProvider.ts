import { HealingRequest, ModelProvider, ProviderSuggestion } from '../types';

/**
 * Default no-key provider so Tiers 1 and 2 work out of the box without API keys.
 */
export class MockProvider implements ModelProvider {
  readonly name = 'none';

  async suggestLocator(
    _request: HealingRequest
  ): Promise<ProviderSuggestion | null> {
    return null;
  }
}
