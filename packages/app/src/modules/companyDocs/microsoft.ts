import type { ConfigApi } from '@backstage/frontend-plugin-api';
import type { IPublicClientApplication } from '@azure/msal-browser';

/** Where Microsoft sends the sign-in window back to. index.tsx answers there instead of starting the portal. */
export const SIGN_IN_PATH = '/microsoft-sign-in';
const SCOPES = ['api://workiq.svc.cloud.microsoft/WorkIQAgent.Ask'];

export interface MicrosoftAccount {
  /** Without asking anyone, if they signed in before. */
  current(): Promise<string | undefined>;
  /** Opens a window, which browsers only allow right after a click. */
  signIn(): Promise<string>;
}

export const settingsOf = (config: ConfigApi) => {
  const clientId = config.getOptionalString('portal.companyDocs.clientId');
  const tenantId = config.getOptionalString('portal.companyDocs.tenantId');
  return clientId && tenantId ? { clientId, tenantId } : undefined;
};

let app: Promise<IPublicClientApplication> | undefined;

/**
 * The person's own Microsoft account, next to their GitHub one. Its token stays in this page's memory: neither the
 * portal's servers nor the model see it, and it is gone after a reload or signing out.
 */
export async function microsoftAccount(
  config: ConfigApi,
): Promise<MicrosoftAccount> {
  const settings = settingsOf(config);
  if (!settings) throw new Error('Company documents are not set up');
  app ??= import('@azure/msal-browser').then(m =>
    m.createStandardPublicClientApplication({
      auth: {
        clientId: settings.clientId,
        authority: `https://login.microsoftonline.com/${settings.tenantId}`,
        redirectUri: `${window.location.origin}${SIGN_IN_PATH}`,
      },
      cache: { cacheLocation: m.BrowserCacheLocation.MemoryStorage },
    }),
  );
  const client = await app.catch(error => {
    app = undefined; // so that the next search can try again
    throw error;
  });
  return {
    async current() {
      const account = client.getActiveAccount();
      if (!account) return undefined;
      return client.acquireTokenSilent({ account, scopes: SCOPES }).then(
        result => result.accessToken,
        () => undefined,
      );
    },
    async signIn() {
      const result = await client.acquireTokenPopup({
        scopes: SCOPES,
        prompt: 'select_account',
      });
      client.setActiveAccount(result.account); // there may be an earlier one
      return result.accessToken;
    },
  };
}
