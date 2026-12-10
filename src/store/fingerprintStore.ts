import * as fs from 'node:fs';
import * as path from 'node:path';
import { ElementFingerprint } from '../types';

/**
 * Persists healthy element fingerprints to a local JSON file so Tier 2
 * similarity matching can recover broken selectors across test runs.
 */
export class FingerprintStore {
  private readonly filePath: string;
  private cache: Record<string, ElementFingerprint> | null = null;

  constructor(
    filePath: string = path.resolve(process.cwd(), '.data', 'fingerprints.json')
  ) {
    this.filePath = filePath;
  }

  private loadAll(): Record<string, ElementFingerprint> {
    if (this.cache) {
      return this.cache;
    }

    if (!fs.existsSync(this.filePath)) {
      this.cache = {};
      return this.cache;
    }

    try {
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      this.cache = JSON.parse(raw) as Record<string, ElementFingerprint>;
    } catch {
      this.cache = {};
    }

    return this.cache;
  }

  get(key: string): ElementFingerprint | undefined {
    return this.loadAll()[key];
  }

  save(fingerprint: ElementFingerprint): void {
    const store = this.loadAll();
    store[fingerprint.key] = fingerprint;

    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.writeFileSync(this.filePath, JSON.stringify(store, null, 2), 'utf-8');
  }
}
