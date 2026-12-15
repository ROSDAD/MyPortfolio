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
  /**
   * Prompt-cache writes and reads as multiples of the input price. They differ by
   * model family: Nova writes free and reads at 0.25x; Claude writes at 1.25x and
   * reads at 0.1x.
   */
  cacheWrite: number;
  cacheRead: number;
}

export function costMicroUsd(u: Usage, p: Prices): number {
  const inputUsd =
    ((u.inputTokens ?? 0) + (u.cacheWriteInputTokens ?? 0) * p.cacheWrite + (u.cacheReadInputTokens ?? 0) * p.cacheRead) *
    p.input;
  const outputUsd = (u.outputTokens ?? 0) * p.output;
  // Tokens × (USD per million) = micro-dollars.
  return Math.ceil(inputUsd + outputUsd);
}

export const monthKey = (d = new Date()) => d.toISOString().slice(0, 7);
