import { HealingRequest, ModelProvider, ProviderSuggestion } from '../types';
import { buildHealingPrompt, parseProviderJson } from './promptUtils';

export class GeminiProvider implements ModelProvider {
  readonly name = 'gemini';

  constructor(
    private readonly apiKey: string,
    private readonly model: string = 'gemini-2.5-flash'
  ) {}

  async suggestLocator(
    request: HealingRequest
  ): Promise<ProviderSuggestion | null> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: buildHealingPrompt(request) }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini API failed with status ${response.status}`);
    }

    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    return text ? parseProviderJson(text) : null;
  }
}
