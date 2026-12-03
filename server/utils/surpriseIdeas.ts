import { createGateway, generateText, Output } from 'ai';
import { FLASH_MODEL } from './poem';
import { buildSurprisePrompt, SurpriseIdeasSchema, trimIdeas, type SurpriseRequest } from './surprise';

/**
 * The model call for 3 surprise ideas, for a buyer of Gezin or Hele familie
 * (surprise.post.ts) and for the teaser (surprise-teaser.post.ts).
 */
export async function writeSurpriseIdeas(apiKey: string | undefined, input: SurpriseRequest) {
  const result = await generateText({
    model: createGateway({ apiKey: apiKey || undefined })(FLASH_MODEL),
    prompt: buildSurprisePrompt(input),
    output: Output.object({ schema: SurpriseIdeasSchema }),
    temperature: 1,
    maxRetries: 2,
    // Ideas need little thought; keep the wait short.
    providerOptions: { google: { thinkingConfig: { thinkingLevel: 'low' } } },
  });
  return { ...trimIdeas(result.output), usage: result.usage };
}
