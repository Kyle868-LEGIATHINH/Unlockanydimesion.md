#!/usr/bin/env node

import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const AUTHORIZED_BUDGET_USD = 99;
const TARGET_PROVIDER = 'agentrouter';
const TARGET_MODEL = 'gpt-5.6-sol';
const STATUS_PATH = resolve('handoff/TOKEN_STATUS.md');
const EVENT_PATH = resolve('.nexus/budget-events.jsonl');
const write = process.argv.includes('--write');

const thresholds = [
  { amount: 49.50, action: 'Update important documentation and record implementation progress.' },
  { amount: 69.30, action: 'Create a full engineering continuity checkpoint and review architecture.' },
  { amount: 79.20, action: 'Complete the first handoff package, audit modules, and run tests.' },
  { amount: 89.10, action: 'Stop major feature work; focus on stabilization and documentation.' },
  { amount: 94.05, action: 'Complete final handoff, run final tests, and preserve the emergency allowance.' },
];

function safeNumber(value) {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return typeof number === 'number' && Number.isFinite(number) ? number : undefined;
}

function tokenShape(tokens = {}) {
  return {
    input: safeNumber(tokens.input) ?? safeNumber(tokens.prompt) ?? 0,
    output: safeNumber(tokens.output) ?? safeNumber(tokens.completion) ?? 0,
    reasoning: safeNumber(tokens.reasoning) ?? 0,
    cacheRead: safeNumber(tokens.cache?.read) ?? safeNumber(tokens.cache_read) ?? 0,
    cacheWrite: safeNumber(tokens.cache?.write) ?? safeNumber(tokens.cache_write) ?? 0,
  };
}

function addTokens(left, right) {
  return {
    input: left.input + right.input,
    output: left.output + right.output,
    reasoning: left.reasoning + right.reasoning,
    cacheRead: left.cacheRead + right.cacheRead,
    cacheWrite: left.cacheWrite + right.cacheWrite,
  };
}

function readOpenCodeUsage() {
  try {
    const output = execFileSync(
      'opencode',
      ['api', 'get', '/api/experimental/session/stats'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 30_000 },
    );
    const payload = JSON.parse(output);
    const stats = payload.data ?? payload;
    const matches = (stats.models ?? []).filter((entry) => (
      entry?.model?.providerID === TARGET_PROVIDER && entry?.model?.id === TARGET_MODEL
    ));
    const tokens = matches.reduce(
      (total, entry) => addTokens(total, tokenShape(entry.tokens)),
      tokenShape(),
    );
    return {
      available: true,
      source: 'OpenCode local session statistics',
      range: stats.range,
      steps: matches.reduce((total, entry) => total + (safeNumber(entry.steps) ?? 0), 0),
      tokens,
      reportedCostUsd: matches.reduce((total, entry) => total + (safeNumber(entry.cost) ?? 0), 0),
      variants: [...new Set(matches.map((entry) => entry.model.variant).filter(Boolean))],
      note: matches.length === 0
        ? 'No matching local model records were found.'
        : 'Token metadata is actual local response metadata. OpenCode cost is not accepted as billing truth because this model is configured with zero catalog pricing.',
    };
  } catch (error) {
    return {
      available: false,
      source: 'OpenCode local session statistics',
      error: error instanceof Error ? error.message.split('\n')[0] : String(error),
      tokens: tokenShape(),
      steps: 0,
      variants: [],
    };
  }
}

function itemModel(item) {
  return item?.model
    ?? item?.modelId
    ?? item?.model_id
    ?? item?.request?.model
    ?? item?.metadata?.model;
}

function itemUsdCost(item) {
  return safeNumber(item?.actualUsdCost)
    ?? safeNumber(item?.usdCost)
    ?? safeNumber(item?.costUsd)
    ?? safeNumber(item?.cost_usd);
}

function itemCredits(item) {
  return safeNumber(item?.creditsCharged) ?? safeNumber(item?.credits_charged);
}

async function fetchJson(url, apiKey) {
  const headers = { Accept: 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status} from configured monitoring endpoint.`);
  return response.json();
}

async function readProviderUsage() {
  const usageUrl = process.env.NEXUS_AGENTROUTER_USAGE_URL;
  const walletUrl = process.env.NEXUS_AGENTROUTER_WALLET_URL;
  const apiKey = process.env.NEXUS_AGENTROUTER_API_KEY ?? process.env.AGENTROUTER_API_KEY;
  if (!usageUrl) {
    return {
      available: false,
      status: 'UNKNOWN',
      note: 'No documented usage endpoint is configured. Set NEXUS_AGENTROUTER_USAGE_URL only after confirming it for this account.',
    };
  }

  try {
    const usagePayload = await fetchJson(usageUrl, apiKey);
    const rawItems = usagePayload.items ?? usagePayload.data?.items ?? usagePayload.data ?? usagePayload.usage;
    const items = Array.isArray(rawItems) ? rawItems : [];
    const matches = items.filter((item) => itemModel(item) === TARGET_MODEL
      || itemModel(item) === `${TARGET_PROVIDER}/${TARGET_MODEL}`);
    const explicitUsdCosts = matches.map(itemUsdCost);
    const allHaveUsd = matches.length > 0 && explicitUsdCosts.every((cost) => cost !== undefined);
    const usdPerCredit = safeNumber(process.env.NEXUS_AGENTROUTER_USD_PER_CREDIT);
    const creditCosts = matches.map(itemCredits);
    const allHaveCredits = matches.length > 0 && creditCosts.every((credits) => credits !== undefined);
    let spendUsd;
    let conversion;
    if (allHaveUsd) {
      spendUsd = explicitUsdCosts.reduce((total, cost) => total + cost, 0);
      conversion = 'Provider supplied explicit USD cost per matching item.';
    } else if (allHaveCredits && usdPerCredit !== undefined) {
      spendUsd = creditCosts.reduce((total, credits) => total + credits, 0) * usdPerCredit;
      conversion = `Credits converted with explicitly configured rate ${usdPerCredit} USD/credit.`;
    }

    let wallet;
    if (walletUrl) {
      try {
        const walletPayload = await fetchJson(walletUrl, apiKey);
        wallet = {
          balanceCredits: safeNumber(walletPayload.balanceCredits ?? walletPayload.data?.balanceCredits),
          balanceUsd: safeNumber(walletPayload.balanceUsd ?? walletPayload.data?.balanceUsd),
        };
      } catch (error) {
        wallet = { error: error instanceof Error ? error.message : String(error) };
      }
    }

    return {
      available: true,
      status: spendUsd === undefined ? 'UNKNOWN' : 'ACTUAL',
      spendUsd,
      conversion,
      matchingItems: matches.length,
      returnedItems: items.length,
      wallet,
      note: spendUsd === undefined
        ? 'Usage was reachable, but matching records did not expose a verified USD cost or an explicitly configured credit conversion.'
        : 'Spend includes only records matching the exact target model identifier.',
    };
  } catch (error) {
    return {
      available: false,
      status: 'UNKNOWN',
      error: error instanceof Error ? error.message : String(error),
      note: 'Provider usage could not be retrieved; no balance or spend was inferred.',
    };
  }
}

function thresholdRows(spendUsd) {
  return thresholds.map((threshold) => {
    const reached = spendUsd === undefined ? 'NOT EVALUATED' : spendUsd >= threshold.amount ? 'REACHED' : 'NOT REACHED';
    return `| $${threshold.amount.toFixed(2)} | ${reached} | ${threshold.action} |`;
  }).join('\n');
}

function formatInteger(value) {
  return Math.round(value ?? 0).toLocaleString('en-US');
}

function renderStatus(snapshot) {
  const { timestamp, local, provider } = snapshot;
  const spend = provider.spendUsd;
  const remaining = spend === undefined ? undefined : Math.max(0, AUTHORIZED_BUDGET_USD - spend);
  return `<!-- NEXUS_BUDGET_STATUS_START -->
## Current Status

- **Monitoring status:** ${provider.status}
- **Authorized GPT-5.6 Sol budget:** $${AUTHORIZED_BUDGET_USD.toFixed(2)}
- **Cumulative spend:** ${spend === undefined ? 'UNKNOWN' : `$${spend.toFixed(4)}`}
- **Remaining authorized budget:** ${remaining === undefined ? 'UNKNOWN' : `$${remaining.toFixed(4)}`}
- **Exact provider/model filter:** \`${TARGET_PROVIDER}/${TARGET_MODEL}\`
- **Last checked:** ${timestamp}

## Locally Observed Usage

| Field | Value | Provenance |
| --- | ---: | --- |
| Requests/steps | ${formatInteger(local.steps)} | ${local.available ? 'OpenCode local metadata' : 'Unavailable'} |
| Input tokens | ${formatInteger(local.tokens.input)} | ${local.available ? 'ACTUAL local metadata' : 'Unavailable'} |
| Output tokens | ${formatInteger(local.tokens.output)} | ${local.available ? 'ACTUAL local metadata' : 'Unavailable'} |
| Reasoning tokens | ${formatInteger(local.tokens.reasoning)} | ${local.available ? 'ACTUAL local metadata' : 'Unavailable'} |
| Cache read tokens | ${formatInteger(local.tokens.cacheRead)} | ${local.available ? 'ACTUAL local metadata' : 'Unavailable'} |
| Cache write tokens | ${formatInteger(local.tokens.cacheWrite)} | ${local.available ? 'ACTUAL local metadata' : 'Unavailable'} |
| OpenCode-calculated cost | $${(local.reportedCostUsd ?? 0).toFixed(6)} | **Not billing truth**; model catalog price is zero |

${local.note ?? local.error ?? ''}

## Provider Billing Interface

${provider.note}${provider.error ? ` Error: ${provider.error}` : ''}

The configured model gateway is \`https://co.agentrouter.org/v1\`. Its public portal documents the OpenAI-compatible inference endpoint, but no wallet or usage endpoint was found. The similarly named \`api.agentrouter.to\` wallet API uses a different host and credential scheme and is **not** assumed to represent this account.

## Budget Thresholds

| Threshold | State | Required action |
| ---: | --- | --- |
${thresholdRows(spend)}

No threshold is treated as reached while spend is UNKNOWN. This is not evidence that spend is zero.
<!-- NEXUS_BUDGET_STATUS_END -->`;
}

function updateStatusFile(snapshot) {
  mkdirSync(dirname(STATUS_PATH), { recursive: true });
  const currentBlock = renderStatus(snapshot);
  const historyMarker = '<!-- NEXUS_BUDGET_HISTORY -->';
  let document = existsSync(STATUS_PATH)
    ? readFileSync(STATUS_PATH, 'utf8')
    : `# GPT-5.6 Sol Budget Status\n\n${currentBlock}\n\n## Snapshot History\n\n| Timestamp | Status | Spend | Local tokens |\n| --- | --- | ---: | ---: |\n${historyMarker}\n`;

  const blockPattern = /<!-- NEXUS_BUDGET_STATUS_START -->[\s\S]*?<!-- NEXUS_BUDGET_STATUS_END -->/;
  if (blockPattern.test(document)) document = document.replace(blockPattern, currentBlock);
  else document = `${document.trim()}\n\n${currentBlock}\n`;

  if (!document.includes(historyMarker)) {
    document += `\n## Snapshot History\n\n| Timestamp | Status | Spend | Local tokens |\n| --- | --- | ---: | ---: |\n${historyMarker}\n`;
  }
  const totalLocalTokens = Object.values(snapshot.local.tokens).reduce((total, value) => total + value, 0);
  const historyRow = `| ${snapshot.timestamp} | ${snapshot.provider.status} | ${snapshot.provider.spendUsd === undefined ? 'UNKNOWN' : `$${snapshot.provider.spendUsd.toFixed(4)}`} | ${formatInteger(totalLocalTokens)} |`;
  document = document.replace(historyMarker, `${historyRow}\n${historyMarker}`);
  writeFileSync(STATUS_PATH, `${document.trim()}\n`);
}

const local = readOpenCodeUsage();
const provider = await readProviderUsage();
const snapshot = {
  timestamp: new Date().toISOString(),
  authorizedBudgetUsd: AUTHORIZED_BUDGET_USD,
  target: { provider: TARGET_PROVIDER, model: TARGET_MODEL },
  local,
  provider,
};

if (write) {
  updateStatusFile(snapshot);
  mkdirSync(dirname(EVENT_PATH), { recursive: true });
  appendFileSync(EVENT_PATH, `${JSON.stringify(snapshot)}\n`);
}

console.log(JSON.stringify(snapshot, null, 2));
