import { createOpenAI } from '@ai-sdk/openai';
import {
  DefaultAzureCredential,
  getBearerTokenProvider,
} from '@azure/identity';
import { createBackendModule } from '@backstage/backend-plugin-api';
import { assistantsModelProvidersExtensionPoint } from '@drewswiredin/backstage-plugin-assistants-backend';
import { type LanguageModelMiddleware, wrapLanguageModel } from 'ai';

const SCOPE = 'https://cognitiveservices.azure.com/.default';

/** What goes with every call: the date, which the model cannot know, and not to keep the conversation at its side. */
export const everyCall = (
  reasoningEffort: string,
  now = () => new Date(),
): LanguageModelMiddleware => ({
  transformParams: async ({ params }) => ({
    ...params,
    prompt: [
      { role: 'system', content: `지금: ${now().toISOString()}` },
      ...params.prompt,
    ],
    providerOptions: {
      ...params.providerOptions,
      openai: {
        reasoningEffort,
        ...params.providerOptions?.openai,
        store: false,
      },
    },
  }),
});

/** Azure OpenAI, asked for with an Entra ID token. There is no API key to keep, which AI Assistants' own type needs. */
export default createBackendModule({
  pluginId: 'assistants',
  moduleId: 'azure-entra',
  register(env) {
    env.registerInit({
      deps: { providers: assistantsModelProvidersExtensionPoint },
      async init({ providers }) {
        providers.addProviderType('azure-entra', ({ config }) => {
          const token = getBearerTokenProvider(
            new DefaultAzureCredential({
              managedIdentityClientId:
                config.getOptionalString('identityClientId'),
            }),
            SCOPE,
          );
          const openai = createOpenAI({
            baseURL: config.getString('baseUrl').replace(/\/$/, ''),
            apiKey: 'unused',
            fetch: async (url, init) => {
              const headers = new Headers(init?.headers);
              headers.set('authorization', `Bearer ${await token()}`);
              return fetch(url, { ...init, headers });
            },
          });
          const middleware = everyCall(
            config.getOptionalString('reasoningEffort') ?? 'low',
          );
          return {
            languageModel: name =>
              wrapLanguageModel({ model: openai.responses(name), middleware }),
          };
        });
      },
    });
  },
});
