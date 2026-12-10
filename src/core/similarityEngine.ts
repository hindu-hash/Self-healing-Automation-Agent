import { DomCandidate, ElementFingerprint } from '../types';

export interface SimilarityMatch {
  candidate: DomCandidate;
  score: number;
  reason: string;
}

/**
 * Computes weighted heuristic similarity between a previously healthy element
 * fingerprint and candidate elements currently present in the DOM.
 */
export class SimilarityEngine {
  findBestMatch(
    fingerprint: ElementFingerprint,
    candidates: DomCandidate[],
    threshold: number
  ): SimilarityMatch | null {
    let best: SimilarityMatch | null = null;

    for (const candidate of candidates) {
      const { score, reason } = this.scoreCandidate(fingerprint, candidate);
      if (score >= threshold && (!best || score > best.score)) {
        best = { candidate, score, reason };
      }
    }

    return best;
  }

  scoreCandidate(
    expected: ElementFingerprint,
    actual: DomCandidate
  ): { score: number; reason: string } {
    // Prevent cross-type false positives (e.g., matching a button to an input)
    if (!this.areTagsCompatible(expected.tag, actual.tag)) {
      return { score: 0, reason: 'incompatible tag' };
    }

    const signals: Array<{ weight: number; value: number; label: string }> = [
      {
        weight: 0.2,
        value: expected.tag === actual.tag ? 1 : 0.5,
        label: 'tag',
      },
    ];

    if (expected.text) {
      signals.push({
        weight: 0.35,
        value: stringSimilarity(expected.text, actual.text),
        label: 'text',
      });
    }

    const semanticExpected = [
      expected.role,
      expected.ariaLabel,
      expected.placeholder,
      expected.name,
      expected.dataTestId,
    ].filter(Boolean);

    if (semanticExpected.length > 0) {
      const checks = [
        compareOptional(expected.role, actual.role),
        compareOptional(expected.ariaLabel, actual.ariaLabel),
        compareOptional(expected.placeholder, actual.placeholder),
        compareOptional(expected.name, actual.name),
        compareOptional(expected.dataTestId, actual.dataTestId),
      ].filter((v): v is number => v !== null);

      const semanticScore =
        checks.reduce((sum, val) => sum + val, 0) / checks.length;
      signals.push({ weight: 0.25, value: semanticScore, label: 'semantics' });
    }

    const expectedStableAttrs = buildStableAttributeTokens(expected.attributes);
    const actualStableAttrs = buildStableAttributeTokens(actual.attributes);
    if (expectedStableAttrs.size > 0) {
      signals.push({
        weight: 0.2,
        value: jaccardSimilarity(expectedStableAttrs, actualStableAttrs),
        label: 'attributes',
      });
    }

    // Classes and parent wrapper tags frequently change in refactors, so keep them low-weight
    const layoutChecks: number[] = [];
    if (expected.classes.length > 0) {
      layoutChecks.push(
        jaccardSimilarity(new Set(expected.classes), new Set(actual.classes))
      );
    }
    if (expected.parentTag) {
      layoutChecks.push(expected.parentTag === actual.parentTag ? 1 : 0);
    }
    if (layoutChecks.length > 0) {
      const layoutScore =
        layoutChecks.reduce((sum, val) => sum + val, 0) / layoutChecks.length;
      signals.push({ weight: 0.05, value: layoutScore, label: 'layout' });
    }

    const totalWeight = signals.reduce((sum, s) => sum + s.weight, 0);
    const weightedSum = signals.reduce((sum, s) => sum + s.weight * s.value, 0);
    const score = totalWeight > 0 ? weightedSum / totalWeight : 0;

    const topSignals = signals
      .filter((s) => s.value >= 0.7)
      .map((s) => s.label)
      .join(', ');

    return {
      score: Number(score.toFixed(4)),
      reason: topSignals ? `matched ${topSignals}` : 'low heuristic overlap',
    };
  }

  private areTagsCompatible(expectedTag: string, actualTag: string): boolean {
    if (expectedTag === actualTag) {
      return true;
    }
    const clickableTags = new Set(['button', 'a']);
    return clickableTags.has(expectedTag) && clickableTags.has(actualTag);
  }
}

function buildStableAttributeTokens(
  attributes: Record<string, string>
): Set<string> {
  const volatileAttrs = new Set(['id', 'class', 'style']);
  const tokens = new Set<string>();
  for (const [k, v] of Object.entries(attributes)) {
    if (!volatileAttrs.has(k)) {
      tokens.add(`${k}=${v}`);
    }
  }
  return tokens;
}

function compareOptional(a?: string, b?: string): number | null {
  if (!a) {
    return null;
  }
  if (!b) {
    return 0;
  }
  return stringSimilarity(a, b);
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) {
    return 1;
  }
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) {
      intersection++;
    }
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function stringSimilarity(a: string, b: string): number {
  const normA = a.trim().toLowerCase();
  const normB = b.trim().toLowerCase();
  if (normA === normB) {
    return 1;
  }
  const maxLen = Math.max(normA.length, normB.length);
  if (maxLen === 0) {
    return 1;
  }
  return 1 - levenshtein(normA, normB) / maxLen;
}

function levenshtein(a: string, b: string): number {
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, j) => j);

  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }

  return dp[b.length];
}
