import { test as base } from '@playwright/test';
import { SelfHealingLocator } from '../src/core/selfHealingLocator';
import { SimilarityEngine } from '../src/core/similarityEngine';
import { createModelProviderFromEnv } from '../src/providers/modelProvider';
import { RepairReporter } from '../src/reporter/repairReporter';
import { FingerprintStore } from '../src/store/fingerprintStore';
import { HealingOptions, ModelProvider } from '../src/types';

export type HealFactory = (
  elementKey: string,
  primaryLocator: string,
  options?: HealingOptions
) => SelfHealingLocator;

type HealingFixtures = {
  healerProvider: ModelProvider;
  heal: HealFactory;
};

const sharedStore = new FingerprintStore();
const sharedSimilarity = new SimilarityEngine();
const sharedReporter = new RepairReporter();

export const test = base.extend<HealingFixtures>({
  healerProvider: async ({}, use) => {
    await use(createModelProviderFromEnv());
  },

  heal: async ({ page, healerProvider }, use, testInfo) => {
    const confidenceThreshold = Number(
      process.env.HEAL_CONFIDENCE_THRESHOLD ?? '0.85'
    );
    const writeBackThreshold = Number(
      process.env.HEAL_WRITEBACK_THRESHOLD ?? '0.90'
    );
    const defaultTimeoutMs = Number(process.env.HEAL_TIMEOUT_MS ?? '2500');

    const factory: HealFactory = (
      elementKey: string,
      primaryLocator: string,
      options: HealingOptions = {}
    ) =>
      new SelfHealingLocator(page, elementKey, primaryLocator, options, {
        testTitle: testInfo.title,
        store: sharedStore,
        similarityEngine: sharedSimilarity,
        provider: healerProvider,
        reporter: sharedReporter,
        confidenceThreshold,
        writeBackThreshold,
        defaultTimeoutMs,
      });

    await use(factory);
  },
});

export { expect } from '@playwright/test';
