import { HealingRequest, ModelProvider, ProviderSuggestion } from '../types';
import { buildHealingPrompt, parseProviderJson } from './promptUtils';

export class OllamaProvider implements ModelProvider {
  readonly name = 'ollama';

  constructor(
    private readonly baseUrl: string = 'http://localhost:11434',
    private readonly model: string = 'llama3.2'
  ) {}

  async suggestLocator(
    request: HealingRequest
  ): Promise<ProviderSuggestion | null> {
    const endpoint = `${this.baseUrl.replace(/\/$/, '')}/api/generate`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.model,
        prompt: buildHealingPrompt(request),
        stream: false,
        format: 'json',
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama API failed with status ${response.status}`);
    }

    const data = (await response.json()) as { response?: string };
    return data.response ? parseProviderJson(data.response) : null;
  }
}
