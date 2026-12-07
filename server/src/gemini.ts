import { GoogleGenAI } from '@google/genai';
import type { Model, Step } from './turn.ts';

// USD per 1M tokens; output includes thinking.
export const PRICES: Record<string, { in: number; out: number }> = {
  'gemini-3.8-flash': { in: 1.5, out: 7.5 },
  'gemini-3.5-flash-lite': { in: 0.3, out: 2.5 },
};

type Usage = { total_input_tokens?: number; total_output_tokens?: number; total_thought_tokens?: number; total_tool_use_tokens?: number };

/** Micro-dollars, rounded up. tokens x USD per 1M tokens is already micro-dollars. */
export function costOf(price: { in: number; out: number }, usage?: Usage): number {
  if (!usage?.total_input_tokens) return 10_000; // no usage (or no input count) reported: charge a flat guess rather than nothing
  const inTokens = (usage.total_input_tokens ?? 0) + (usage.total_tool_use_tokens ?? 0);
  const outTokens = (usage.total_output_tokens ?? 0) + (usage.total_thought_tokens ?? 0);
  return Math.ceil(inTokens * price.in + outTokens * price.out);
}

// The SDK types steps and tools strictly; our Step/Tool shapes match them at runtime, so cast only `input`.
export function geminiModel(name: string, spend: (microDollars: number) => Promise<void>): Model {
  const price = PRICES[name];
  if (!price) throw new Error(`no price for model ${name}`);
  const ai = new GoogleGenAI({}); // reads GEMINI_API_KEY from the environment
  return async ({ input, system, tools }) => {
    const interaction = await ai.interactions.create({
      model: name,
      input: input as never,
      system_instruction: system,
      tools,
      store: false,
      generation_config: { tool_choice: 'any' },
    });
    await spend(costOf(price, interaction.usage)); // a failed count fails the request
    return { steps: (interaction.steps ?? []) as unknown as Step[] };
  };
}
