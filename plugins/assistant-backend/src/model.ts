import { createOpenAI } from '@ai-sdk/openai';
import {
  DefaultAzureCredential,
  getBearerTokenProvider,
} from '@azure/identity';
import type { RootConfigService } from '@backstage/backend-plugin-api';
import type { LanguageModel } from 'ai';

const SCOPE = 'https://cognitiveservices.azure.com/.default';

/** The model on Azure OpenAI, asked for with an Entra ID token. There is no API key to keep. */
export function modelFromConfig(
  config: RootConfigService,
): LanguageModel | undefined {
  const endpoint = config.getOptionalString('assistant.endpoint');
  if (!endpoint) return undefined;
  const token = getBearerTokenProvider(
    new DefaultAzureCredential({
      managedIdentityClientId: config.getOptionalString(
        'assistant.identityClientId',
      ),
    }),
    SCOPE,
  );
  const openai = createOpenAI({
    baseURL: endpoint.replace(/\/$/, ''),
    apiKey: 'unused',
    fetch: async (url, init) => {
      const headers = new Headers(init?.headers);
      headers.set('authorization', `Bearer ${await token()}`);
      return fetch(url, { ...init, headers });
    },
  });
  return openai.responses(config.getString('assistant.deployment'));
}
