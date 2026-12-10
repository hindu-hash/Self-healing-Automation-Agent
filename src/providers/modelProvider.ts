import { ModelProvider } from '../types';
import { GeminiProvider } from './geminiProvider';
import { MockProvider } from './mockProvider';
import { OllamaProvider } from './ollamaProvider';
import { OpenAIProvider } from './openaiProvider';

/**
 * Instantiates the configured Tier 3 ModelProvider from environment variables.
 * Falls back to MockProvider if a cloud provider is selected without an API key.
 */
export function createModelProviderFromEnv(): ModelProvider {
  const provider = (process.env.HEALER_PROVIDER ?? 'none').toLowerCase();

  if (provider === 'gemini' && process.env.GEMINI_API_KEY) {
    return new GeminiProvider(
      process.env.GEMINI_API_KEY,
      process.env.GEMINI_MODEL || 'gemini-2.5-flash'
    );
  }

  if (provider === 'openai' && process.env.OPENAI_API_KEY) {
    return new OpenAIProvider(
      process.env.OPENAI_API_KEY,
      process.env.OPENAI_MODEL || 'gpt-4o-mini'
    );
  }

  if (provider === 'ollama') {
    return new OllamaProvider(
      process.env.OLLAMA_BASE_URL || 'http://localhost:11434',
      process.env.OLLAMA_MODEL || 'llama3.2'
    );
  }

  return new MockProvider();
}
