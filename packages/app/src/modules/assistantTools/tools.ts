import {
  ApiHolder,
  discoveryApiRef,
  fetchApiRef,
  githubAuthApiRef,
  translationApiRef,
} from '@backstage/frontend-plugin-api';
import { scaffolderApiRef } from '@backstage/plugin-scaffolder-react';
import { defineAssistantTool } from '@internal/plugin-assistant-react';
import { z } from 'zod';
import { portalTranslationRef } from '../language';
import { checkPersonalAccount, INSTALL } from '../repoOwner/account';

/** For the person who is asked. What goes back to the model is in English, and it answers in the person's language. */
const wordsFor = (apis: ApiHolder) =>
  apis.get(translationApiRef)!.getTranslation(portalTranslationRef).t;

const same = (a: unknown, b: unknown) =>
  String(a).toLowerCase() === String(b).toLowerCase();

const show = (value: unknown) =>
  typeof value === 'string' ? value : JSON.stringify(value);

/** The values a template may ask for, those behind a condition too. Whether they fit together the portal checks. */
function fieldsOf(schema: any): Array<[string, any]> {
  if (!schema || typeof schema !== 'object') return [];
  const parts = [
    ...['allOf', 'anyOf', 'oneOf'].flatMap(key => schema[key] ?? []),
    ...['then', 'else'].map(key => schema[key]),
    ...['dependencies', 'dependentSchemas'].flatMap(key =>
      Object.values(schema[key] ?? {}).filter(part => !Array.isArray(part)),
    ),
  ];
  return [
    ...Object.entries<any>(schema.properties ?? {}),
    // A default behind a condition is not one before the condition holds.
    ...parts
      .flatMap(fieldsOf)
      .map(([name, field]): [string, any] => [
        name,
        { ...field, default: undefined },
      ]),
  ];
}

export const runTemplate = defineAssistantTool({
  name: 'run_template',
  description:
    'Run a software template with these values. Read its Template entity first: spec.parameters lists the values, which are required and what they may be. The portal shows the user what will be made and runs it only if they approve, so do not ask for permission yourself. Returns { taskId } for watch_task, { declined: true }, or { error } saying what to correct. Never put tokens or other secrets in the values.',
  parameters: z.object({
    templateRef: z.string().describe('e.g. template:default/event-notes'),
    values: z.record(z.string(), z.unknown()),
  }),
  handler: async ({ templateRef, values: given }, { apis, confirm }) => {
    const scaffolder = apis.get(scaffolderApiRef)!;
    const template = await scaffolder.getTemplateParameterSchema(templateRef);
    // The first mention of a name is the one that describes it.
    const fields = [
      ...new Map(
        template.steps.flatMap(step => fieldsOf(step.schema)).reverse(),
      ),
    ].reverse();
    const values: Record<string, any> = {};
    for (const [name, field] of fields) {
      const value = given[name] ?? field.default;
      if (value !== undefined && value !== '') values[name] = value;
    }
    const unknown = Object.keys(given).filter(
      name => !fields.some(([known]) => known === name),
    );
    if (unknown.length) {
      return {
        error: `This template has no such values: ${unknown.join(', ')}`,
        fields: fields.map(([name]) => name),
      };
    }

    // In a personal account the person's own GitHub sign-in makes the repository. The model never sees the token.
    let secrets: Record<string, string> | undefined;
    const owner = fields.find(([, field]) => field['ui:field'] === 'RepoOwner');
    if (owner) {
      const [name, field] = owner;
      const org = field['ui:options']?.org;
      if (same(values[name], org)) {
        values[name] = org; // templates compare it letter by letter
      } else {
        const token = await apis.get(githubAuthApiRef)!.getAccessToken();
        const { login, installed } = await checkPersonalAccount(token);
        if (!same(values[name], login)) {
          return {
            error: `${name} can only be ${org} or the user's own account, ${login}`,
          };
        }
        if (!installed) {
          return {
            error: `The user first has to install the portal's app on their personal account: ${INSTALL}`,
          };
        }
        values[name] = login;
        secrets = { GITHUB_USER_TOKEN: token };
      }
    }

    const t = wordsFor(apis);
    const { confirmed } = await confirm({
      title: t('confirm.run', { template: template.title }),
      message: t('confirm.runText'),
      details: fields
        .filter(([name]) => values[name] !== undefined)
        .map(([name, field]) => ({
          label: field.title ?? name,
          value: show(values[name]),
        })),
      confirmLabel: t('confirm.runLabel'),
    });
    if (!confirmed) return { declined: true };
    const { taskId } = await scaffolder.scaffold({
      templateRef,
      values,
      secrets,
    });
    return { taskId, page: `/create/tasks/${taskId}` };
  },
});

const FINISHED = ['completed', 'failed', 'cancelled'];

export const watchTask = defineAssistantTool({
  name: 'watch_task',
  description:
    'Wait for a template run to finish, for up to a minute, and get its status, steps and result links. If it is still "processing", call it again.',
  parameters: z.object({ taskId: z.string() }),
  handler: async ({ taskId }, { apis }) => {
    const scaffolder = apis.get(scaffolderApiRef)!;
    const until = Date.now() + 60_000;
    let task = await scaffolder.getTask(taskId);
    while (!FINISHED.includes(task.status) && Date.now() < until) {
      await new Promise(resolve => setTimeout(resolve, 1500));
      task = await scaffolder.getTask(taskId);
    }
    const events = await readEvents(apis, taskId);
    const steps = task.spec.steps.map(step => ({
      name: step.name,
      status:
        [...events]
          .reverse()
          .find(e => e.body?.stepId === step.id && e.body.status)?.body
          .status ?? 'open',
    }));
    return {
      status: task.status,
      steps,
      links: events.find(e => e.type === 'completion')?.body?.output?.links,
      messages:
        task.status === 'failed'
          ? events.slice(-5).map(e => e.body?.message)
          : undefined,
      page: `/create/tasks/${taskId}`,
    };
  },
});

async function readEvents(apis: any, taskId: string): Promise<any[]> {
  const base = await apis.get(discoveryApiRef)!.getBaseUrl('scaffolder');
  const reply = await apis
    .get(fetchApiRef)!
    .fetch(`${base}/v2/tasks/${encodeURIComponent(taskId)}/events`);
  return reply.ok ? reply.json() : [];
}

export const deleteRepository = defineAssistantTool({
  name: 'delete_repository',
  description:
    'Delete a GitHub repository the user made through this portal. Only when the user asked for this one to be deleted. The portal asks them to type its name, and its server refuses repositories made by others, ones without a record and templates. Cannot be undone.',
  parameters: z.object({
    repository: z
      .string()
      .regex(/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/)
      .describe('owner/name'),
  }),
  handler: async ({ repository }, { apis, confirm }) => {
    // Before asking, so that nothing is left to wait for between the user's yes and the deletion.
    // It goes straight to the portal: the assistant's backend never has this token, so it could not do this on its own.
    const token = await apis.get(githubAuthApiRef)!.getAccessToken();
    const base = await apis.get(discoveryApiRef)!.getBaseUrl('repositories');
    const t = wordsFor(apis);
    const { confirmed, typed } = await confirm({
      title: t('confirm.delete'),
      message: t('confirm.deleteText'),
      details: [{ label: t('confirm.repository'), value: repository }],
      confirmLabel: t('confirm.deleteLabel'),
      danger: true,
      typeToConfirm: repository,
    });
    if (!confirmed) return { declined: true };
    const reply = await apis.get(fetchApiRef)!.fetch(`${base}/${repository}`, {
      method: 'DELETE',
      headers: {
        'content-type': 'application/json',
        'x-github-token': token,
      },
      body: JSON.stringify({ confirm: typed.trim() }),
    });
    if (!reply.ok) {
      const body = await reply.json().catch(() => undefined);
      return {
        error: body?.error?.message ?? `The portal answered ${reply.status}`,
      };
    }
    return {
      deleted: repository,
      note: 'It leaves the catalog within a minute',
    };
  },
});
