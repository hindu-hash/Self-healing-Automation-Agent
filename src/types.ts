export type HealingTier =
  | 'tier1-deterministic'
  | 'tier2-similarity'
  | 'tier3-llm';

export interface DomElementProfile {
  tag: string;
  text: string;
  role?: string;
  ariaLabel?: string;
  dataTestId?: string;
  id?: string;
  name?: string;
  placeholder?: string;
  classes: string[];
  parentTag?: string;
  attributes: Record<string, string>;
}

export interface ElementFingerprint extends DomElementProfile {
  key: string;
  primaryLocator: string;
  updatedAt: string;
}

export interface DomCandidate extends DomElementProfile {
  suggestedLocator: string;
}

export interface HealingOptions {
  /** Optional explicit ARIA role fallback for Tier 1 healing. */
  role?: {
    role: string;
    name?: string | RegExp;
  };
  /** Optional ordered list of backup selectors for Tier 1 healing. */
  backups?: string[];
  /** Human-readable intent passed to Tier 3 LLM fallback if Tiers 1 and 2 miss. */
  intent?: string;
  /** Timeout (ms) for primary locator before triggering self-healing. */
  timeoutMs?: number;
}

export interface HealingRequest {
  elementKey: string;
  action: string;
  originalLocator: string;
  intent?: string;
  fingerprint?: ElementFingerprint;
  ariaSnapshot: string;
}

export interface ProviderSuggestion {
  locator: string;
  confidence: number;
  reason: string;
}

export interface ModelProvider {
  readonly name: string;
  suggestLocator(request: HealingRequest): Promise<ProviderSuggestion | null>;
}

export interface RepairRecord {
  timestamp: string;
  elementKey: string;
  testTitle: string;
  action: string;
  originalLocator: string;
  healedLocator: string;
  tier: HealingTier;
  confidence: number;
  autoWriteBackEligible: boolean;
  provider?: string;
  reason: string;
}
