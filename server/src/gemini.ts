import { GoogleGenAI } from '@google/genai';
import type { Model, Step } from './turn.ts';

// The SDK types steps and tools strictly; our Step/Tool shapes match them at runtime, so cast only `input`.
export function geminiModel(): Model {
  const ai = new GoogleGenAI({}); // reads GEMINI_API_KEY from the environment
  return async ({ input, system, tools }) => {
    const interaction = await ai.interactions.create({
      model: process.env.GEMINI_MODEL ?? 'gemini-3.8-flash',
      input: input as never,
      system_instruction: system,
      tools,
      store: false,
      generation_config: { tool_choice: 'any' },
    });
    return { steps: (interaction.steps ?? []) as unknown as Step[] };
  };
}
