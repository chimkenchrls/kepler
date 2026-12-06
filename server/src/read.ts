import type { ReadRequest, ReadResponse } from '../../src/orbi/protocol.ts';
import { READ_PHOTO, READ_TOOL, READ_VOICE } from './prompt.ts';
import type { Model } from './turn.ts';

const M4A = new Set(['audio/mp4', 'audio/x-m4a']);

export async function readMedia(model: Model, req: ReadRequest): Promise<ReadResponse> {
  const voice = req.kind === 'voice';
  const media = { type: voice ? 'audio' : 'image', data: req.data, mime_type: M4A.has(req.mimeType) ? 'audio/m4a' : req.mimeType };
  const { steps } = await model({
    input: [{ type: 'user_input', content: [{ type: 'text', text: 'Read this.' }, media] }],
    system: voice ? READ_VOICE : READ_PHOTO,
    tools: [READ_TOOL],
  });
  const c = steps.find((s) => s.type === 'function_call' && s.name === 'read') as { arguments?: { text?: unknown } } | undefined;
  return { text: String(c?.arguments?.text ?? '').trim() };
}
