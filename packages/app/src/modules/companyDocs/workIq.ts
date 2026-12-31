import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const ENDPOINT = 'https://workiq.svc.cloud.microsoft/mcp';
const MOST = 8;
const LONGEST = 4000;

export interface Found {
  title: string;
  url?: string;
  label?: string;
  text?: string;
  /** Why there is no text. */
  withheld?: string;
}

/**
 * Searches what the owner of the token can open in SharePoint and OneDrive, and nothing else: Work IQ could look
 * through mail, chats and meetings too, and has tools that change things.
 */
export async function searchFiles(
  token: string,
  query: string,
): Promise<Found[]> {
  const client = new Client({ name: 'developer-portal', version: '1.0.0' });
  const transport = new StreamableHTTPClientTransport(new URL(ENDPOINT), {
    requestInit: { headers: { authorization: `Bearer ${token}` } },
    fetch: (url, init) => window.fetch(url, init),
  });
  try {
    await client.connect(transport);
    const reply: any = await client.callTool(
      {
        name: 'retrieve',
        arguments: {
          query,
          strategy: 'grounding',
          capabilities: [{ name: 'OneDriveAndSharePoint' }],
        },
      },
      undefined,
      { timeout: 90_000 },
    );
    const found =
      reply.structuredContent?.['application/vnd.ms-workiq.retrieval'];
    if (reply.isError || found?.stoppedReason !== 'completed') {
      throw new Error(
        found?.error ??
          reply.content?.[0]?.text ??
          `Work IQ did not finish (${found?.stoppedReason ?? 'no answer'})`,
      );
    }
    return (found.results ?? []).slice(0, MOST).map(toFound);
  } finally {
    await client.close();
  }
}

function toFound(result: any): Found {
  const { document } = result.resourceMetadata ?? {};
  const found: Found = {
    title: document?.title ?? result.webUrl ?? result.id,
    url: result.webUrl,
    label: result.sensitivityLabel?.displayName,
  };
  // Work IQ: anything but "allowed", a missing value too, is not a yes.
  return result.contentProtection === 'allowed'
    ? { ...found, text: String(result.markdown ?? '').slice(0, LONGEST) }
    : { ...found, withheld: 'Protected. The user can open it at the url.' };
}
