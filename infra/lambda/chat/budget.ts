// Turns Bedrock token usage into an estimated cost, kept in micro-dollars so the
// monthly counter in DynamoDB stays an integer.

export interface Usage {
  inputTokens?: number;
  outputTokens?: number;
  cacheReadInputTokens?: number;
  cacheWriteInputTokens?: number;
}

export interface Prices {
  /** USD per million input tokens. */
  input: number;
  /** USD per million output tokens. */
  output: number;
}

// Bedrock prices cache writes at 1.25x and cache reads at 0.1x the input price.
const CACHE_WRITE = 1.25;
const CACHE_READ = 0.1;

export function costMicroUsd(u: Usage, p: Prices): number {
  const inputUsd =
    ((u.inputTokens ?? 0) + (u.cacheWriteInputTokens ?? 0) * CACHE_WRITE + (u.cacheReadInputTokens ?? 0) * CACHE_READ) *
    p.input;
  const outputUsd = (u.outputTokens ?? 0) * p.output;
  // Tokens × (USD per million) = micro-dollars.
  return Math.ceil(inputUsd + outputUsd);
}

export const monthKey = (d = new Date()) => d.toISOString().slice(0, 7);
