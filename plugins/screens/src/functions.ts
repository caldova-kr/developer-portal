import { parseEntityRef } from '@backstage/catalog-model';
import type { ApiHolder } from '@backstage/frontend-plugin-api';
import { catalogApiRef } from '@backstage/plugin-catalog-react';
import { z } from 'zod';

export interface PageContext {
  apis: ApiHolder;
  /** Shows another page of the portal. */
  navigate: (path: string) => void;
}

/** What generated screens may do in the portal, right after the user clicked in them. */
export interface PageFunction<T = any> {
  /** snake_case; screens call it in camelCase. */
  name: string;
  description: string;
  parameters: z.ZodType<T>;
  handler: (args: T, context: PageContext) => Promise<unknown>;
}

const define = <T>(fn: PageFunction<T>): PageFunction<T> => fn;

/** A page of this portal, or nothing. Not another site, and not an address of the backend. */
export function toPortalPath(path: string): string | undefined {
  if (!path.startsWith('/')) return undefined;
  let url: URL;
  try {
    url = new URL(path, window.location.origin);
  } catch {
    return undefined;
  }
  if (url.origin !== window.location.origin) return undefined;
  if (/^\/(api(\/|$)|\/)/i.test(url.pathname)) return undefined;
  return `${url.pathname}${url.search}${url.hash}`;
}

export const openPage = define({
  name: 'open_page',
  description:
    'Show a page of the portal to the user. Paths: / (home), /catalog, /catalog/<namespace>/<kind>/<name> (an entity), /create (templates), /create/tasks/<taskId>, /api-docs, /catalog-graph, /tech-radar, /announcements, /search?query=<words>, /settings. Use it when the user wants to go somewhere or should see the real page.',
  parameters: z.object({ path: z.string().describe('Starts with /') }),
  handler: async ({ path }, { navigate }) => {
    const target = toPortalPath(path);
    if (!target) return { error: 'Only pages of this portal, starting with /' };
    navigate(target);
    return { opened: target };
  },
});

export const fillTemplateForm = define({
  name: 'fill_template_form',
  description:
    'Open the form of a software template with values already filled in, for the user to check and submit there. Use it when the user prefers the form; otherwise run_template does the whole job in the conversation.',
  parameters: z.object({
    templateRef: z.string().describe('e.g. template:default/event-notes'),
    values: z.record(z.string(), z.unknown()).default({}),
  }),
  handler: async ({ templateRef, values }, { navigate }) => {
    const { namespace, name } = parseEntityRef(templateRef, {
      defaultKind: 'template',
      defaultNamespace: 'default',
    });
    const formData = encodeURIComponent(JSON.stringify(values));
    navigate(
      `/create/templates/${encodeURIComponent(namespace)}/${encodeURIComponent(
        name,
      )}?formData=${formData}`,
    );
    return { opened: templateRef };
  },
});

/** Live data without another turn of the model. Reads what the signed-in person can read. */
export const queryCatalog = define({
  name: 'query_catalog',
  description:
    'Read entities of the software catalog live, e.g. for a filter or a refresh button. filter: {"kind":"component","spec.type":"website"}; text searches everything. Returns { items: Entity[], totalItems }.',
  parameters: z.object({
    filter: z
      .record(z.string(), z.union([z.string(), z.array(z.string())]))
      .optional(),
    text: z.string().max(200).optional(),
    fields: z.array(z.string()).optional(),
    limit: z.number().int().min(1).max(200).default(50),
  }),
  handler: async ({ filter, text, fields, limit }, { apis }) => {
    const { items, totalItems } = await apis.get(catalogApiRef)!.queryEntities({
      filter,
      fields,
      limit,
      ...(text && { fullTextFilter: { term: text } }),
    });
    return { items, totalItems };
  },
});

/** `send` puts the text into the conversation, or says that it cannot yet. */
export const askAssistant = (send: (text: string) => boolean) =>
  define({
    name: 'ask_assistant',
    description:
      'Continue the conversation with this text as if the user had typed it.',
    parameters: z.object({ text: z.string().trim().min(1).max(4000) }),
    handler: async ({ text }) =>
      send(text) ? { asked: true } : { error: 'Not ready yet' },
  });
