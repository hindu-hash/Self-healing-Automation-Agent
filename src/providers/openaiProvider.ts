import { HealingRequest, ModelProvider, ProviderSuggestion } from '../types';
import { buildHealingPrompt, parseProviderJson } from './promptUtils';

export class OpenAIProvider implements ModelProvider {
  readonly name = 'openai';

  constructor(
    private readonly apiKey: string,
    private readonly model: string = 'gpt-4o-mini'
  ) {}

  async suggestLocator(
    request: HealingRequest
  ): Promise<ProviderSuggestion | null> {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: buildHealingPrompt(request) }],
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API failed with status ${response.status}`);
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content;
    return text ? parseProviderJson(text) : null;
  }
}
