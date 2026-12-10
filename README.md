# Self-Healing Playwright + TypeScript Agent

A three-tier self-healing UI test automation starter project built with **Playwright**, **TypeScript**, and **VS Code**.

## Architecture Overview

1. **Tier 1 — Deterministic Fallbacks (`backups` & `getByRole`)**: Instant, zero-cost recovery using explicit backup selectors or ARIA roles.
2. **Tier 2 — DOM Fingerprint Similarity (`src/core/similarityEngine.ts`)**: Records healthy element metadata in `.data/fingerprints.json` on passing runs, then scores live DOM candidates by tag, text, ARIA semantics, attributes, and parent tag.
3. **Tier 3 — Pluggable AI Model Provider (`src/providers/`)**: Invoked only when Tiers 1 and 2 miss. Sends Playwright's `ariaSnapshot()` and step intent to **Gemini**, **OpenAI**, **local Ollama**, or a **no-key fallback**, and validates uniqueness (`count() === 1`) before acting.
4. **Safe Repair Reporter (`src/reporter/repairReporter.ts`)**: Logs confidence scores and writes reviewable selector diffs to `.data/healing-reports/latest-repair-patches.md` instead of silently mutating tests.

## Quick Start in VS Code

1. Open this folder in **VS Code** (`File -> Open Folder...`).
2. Install the recommended **Playwright Test for VS Code** extension.
3. Install dependencies and Chromium (already done if scaffolded by the assistant):
   ```bash
   npm install
   npx playwright install chromium
   ```
4. Copy `.env.example` to `.env` if you want to enable a Tier 3 model provider (`gemini`, `openai`, or `ollama`).
5. Run type-checking and tests:
   ```bash
   npm run typecheck
   npm test
   ```
