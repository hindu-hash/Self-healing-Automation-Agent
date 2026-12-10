import * as fs from 'node:fs';
import * as path from 'node:path';
import { RepairRecord } from '../types';

/**
 * Records healing events to JSON and Markdown diff files so selector changes
 * can be reviewed in VS Code Source Control instead of mutating tests silently.
 */
export class RepairReporter {
  private readonly outputDir: string;

  constructor(
    outputDir: string = path.resolve(process.cwd(), '.data', 'healing-reports')
  ) {
    this.outputDir = outputDir;
  }

  record(entry: RepairRecord): void {
    fs.mkdirSync(this.outputDir, { recursive: true });

    const jsonPath = path.join(this.outputDir, 'repairs.json');
    const existing = this.readExisting(jsonPath);
    existing.push(entry);
    fs.writeFileSync(jsonPath, JSON.stringify(existing, null, 2), 'utf-8');

    const markdownPath = path.join(this.outputDir, 'latest-repair-patches.md');
    const diffSnippet = [
      `## ${entry.elementKey} (${entry.tier})`,
      `- **Test:** ${entry.testTitle}`,
      `- **Action:** \`${entry.action}\``,
      `- **Confidence:** ${(entry.confidence * 100).toFixed(1)}% (write-back eligible: ${entry.autoWriteBackEligible})`,
      entry.provider ? `- **Provider:** ${entry.provider}` : null,
      `- **Reason:** ${entry.reason}`,
      '```diff',
      `- ${entry.originalLocator}`,
      `+ ${entry.healedLocator}`,
      '```',
      '',
    ]
      .filter((line): line is string => line !== null)
      .join('\n');

    fs.appendFileSync(markdownPath, `${diffSnippet}\n`, 'utf-8');
  }

  private readExisting(jsonPath: string): RepairRecord[] {
    if (!fs.existsSync(jsonPath)) {
      return [];
    }
    try {
      return JSON.parse(fs.readFileSync(jsonPath, 'utf-8')) as RepairRecord[];
    } catch {
      return [];
    }
  }
}
