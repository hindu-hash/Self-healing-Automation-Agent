import { Locator, Page } from '@playwright/test';
import { RepairReporter } from '../reporter/repairReporter';
import { FingerprintStore } from '../store/fingerprintStore';
import {
  HealingOptions,
  HealingTier,
  ModelProvider,
} from '../types';
import { captureElementProfile, collectDomCandidates } from './domInspector';
import { SimilarityEngine } from './similarityEngine';

export interface HealingRuntimeConfig {
  testTitle: string;
  store: FingerprintStore;
  similarityEngine: SimilarityEngine;
  provider: ModelProvider;
  reporter: RepairReporter;
  confidenceThreshold: number;
  writeBackThreshold: number;
  defaultTimeoutMs: number;
}

/**
 * Wraps Playwright interactions with a three-tier self-healing fallback funnel:
 * Tier 1: Deterministic backups / ARIA roles
 * Tier 2: Local DOM fingerprint similarity scoring
 * Tier 3: Pluggable LLM provider using Playwright's ariaSnapshot()
 */
export class SelfHealingLocator {
  constructor(
    private readonly page: Page,
    private readonly elementKey: string,
    private readonly primaryLocator: string,
    private readonly options: HealingOptions,
    private readonly config: HealingRuntimeConfig
  ) {}

  async click(): Promise<void> {
    const timeout = this.options.timeoutMs ?? this.config.defaultTimeoutMs;
    await this.executeWithHealing('click', (locator) =>
      locator.click({ timeout })
    );
  }

  async fill(value: string): Promise<void> {
    const timeout = this.options.timeoutMs ?? this.config.defaultTimeoutMs;
    await this.executeWithHealing('fill', (locator) =>
      locator.fill(value, { timeout })
    );
  }

  async textContent(): Promise<string | null> {
    const timeout = this.options.timeoutMs ?? this.config.defaultTimeoutMs;
    return await this.executeWithHealing('textContent', (locator) =>
      locator.textContent({ timeout })
    );
  }

  private async executeWithHealing<T>(
    actionName: string,
    action: (locator: Locator) => Promise<T>
  ): Promise<T> {
    const primary = this.page.locator(this.primaryLocator);

    try {
      const result = await action(primary);
      await this.recordHealthyFingerprint(primary);
      return result;
    } catch (primaryError) {
      // Tier 1: Deterministic backup selectors and ARIA roles
      const tier1 = await this.tryTier1Deterministic();
      if (tier1) {
        const result = await action(tier1.locator);
        this.logRepair(
          actionName,
          tier1.descriptor,
          'tier1-deterministic',
          1.0,
          tier1.reason
        );
        return result;
      }

      // Tier 2: Local DOM fingerprint similarity scoring
      const tier2 = await this.tryTier2Similarity();
      if (tier2) {
        const result = await action(tier2.locator);
        this.logRepair(
          actionName,
          tier2.selector,
          'tier2-similarity',
          tier2.score,
          tier2.reason
        );
        return result;
      }

      // Tier 3: Pluggable LLM provider with Playwright ariaSnapshot()
      const tier3 = await this.tryTier3Provider(actionName);
      if (tier3) {
        const result = await action(tier3.locator);
        this.logRepair(
          actionName,
          tier3.selector,
          'tier3-llm',
          tier3.confidence,
          tier3.reason,
          this.config.provider.name
        );
        return result;
      }

      const snapshot = await this.safeAriaSnapshot();
      const message =
        primaryError instanceof Error
          ? primaryError.message
          : String(primaryError);
      throw new Error(
        `[Self-Healing] All 3 tiers failed for "${this.elementKey}" (${this.primaryLocator}).\nOriginal error: ${message}\nLive ARIA snapshot:\n${snapshot}`
      );
    }
  }

  private async recordHealthyFingerprint(locator: Locator): Promise<void> {
    const profile = await captureElementProfile(locator);
    if (!profile) {
      return;
    }
    this.config.store.save({
      ...profile,
      key: this.elementKey,
      primaryLocator: this.primaryLocator,
      updatedAt: new Date().toISOString(),
    });
  }

  private async tryTier1Deterministic(): Promise<{
    locator: Locator;
    descriptor: string;
    reason: string;
  } | null> {
    for (const backup of this.options.backups ?? []) {
      const candidate = this.page.locator(backup);
      if ((await candidate.count()) === 1) {
        return {
          locator: candidate,
          descriptor: backup,
          reason: 'matched explicit backup selector',
        };
      }
    }

    if (this.options.role) {
      const roleLocator = this.page.getByRole(
        this.options.role.role as Parameters<Page['getByRole']>[0],
        this.options.role.name ? { name: this.options.role.name } : undefined
      );
      if ((await roleLocator.count()) === 1) {
        return {
          locator: roleLocator,
          descriptor: `getByRole('${this.options.role.role}', { name: '${String(this.options.role.name ?? '')}' })`,
          reason: 'matched ARIA role and accessible name',
        };
      }
    }

    return null;
  }

  private async tryTier2Similarity(): Promise<{
    locator: Locator;
    selector: string;
    score: number;
    reason: string;
  } | null> {
    const fingerprint = this.config.store.get(this.elementKey);
    if (!fingerprint) {
      return null;
    }

    const candidates = await collectDomCandidates(this.page);
    const match = this.config.similarityEngine.findBestMatch(
      fingerprint,
      candidates,
      this.config.confidenceThreshold
    );

    if (!match) {
      return null;
    }

    const healedLocator = this.page.locator(match.candidate.suggestedLocator);
    if ((await healedLocator.count()) !== 1) {
      return null;
    }

    return {
      locator: healedLocator,
      selector: match.candidate.suggestedLocator,
      score: match.score,
      reason: match.reason,
    };
  }

  private async tryTier3Provider(actionName: string): Promise<{
    locator: Locator;
    selector: string;
    confidence: number;
    reason: string;
  } | null> {
    const ariaSnapshot = await this.safeAriaSnapshot();
    const suggestion = await this.config.provider.suggestLocator({
      elementKey: this.elementKey,
      action: actionName,
      originalLocator: this.primaryLocator,
      intent: this.options.intent,
      fingerprint: this.config.store.get(this.elementKey),
      ariaSnapshot,
    });

    if (
      !suggestion ||
      suggestion.confidence < this.config.confidenceThreshold
    ) {
      return null;
    }

    const candidate = this.page.locator(suggestion.locator);
    if ((await candidate.count()) !== 1) {
      return null;
    }

    return {
      locator: candidate,
      selector: suggestion.locator,
      confidence: suggestion.confidence,
      reason: suggestion.reason,
    };
  }

  private async safeAriaSnapshot(): Promise<string> {
    try {
      return await this.page.locator('body').ariaSnapshot();
    } catch {
      return '(ariaSnapshot unavailable)';
    }
  }

  private logRepair(
    action: string,
    healedLocator: string,
    tier: HealingTier,
    confidence: number,
    reason: string,
    provider?: string
  ): void {
    const autoWriteBackEligible =
      confidence >= this.config.writeBackThreshold;

    console.warn(
      `[Self-Healing][${tier}] "${this.elementKey}" healed "${this.primaryLocator}" -> "${healedLocator}" (confidence=${confidence.toFixed(2)})`
    );

    this.config.reporter.record({
      timestamp: new Date().toISOString(),
      elementKey: this.elementKey,
      testTitle: this.config.testTitle,
      action,
      originalLocator: this.primaryLocator,
      healedLocator,
      tier,
      confidence,
      autoWriteBackEligible,
      provider,
      reason,
    });
  }
}
