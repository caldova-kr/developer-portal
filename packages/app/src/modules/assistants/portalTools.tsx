import { useRef, useState } from 'react';
import {
  useApiHolder,
  useTranslationRef,
} from '@backstage/frontend-plugin-api';
import type {
  AssistantClientTool,
  ClientToolRenderProps,
} from '@drewswiredin/backstage-plugin-assistants';
import type {
  ConfirmRequest,
  ConfirmResult,
} from '@internal/plugin-assistant-react';
import {
  callTool,
  collapseScreens,
  fillTemplateForm,
} from '@internal/plugin-screens';
import { useAnswer } from '@internal/plugin-screens/assistants';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import {
  deleteRepository,
  runTemplate,
  watchTask,
} from '../assistantTools/tools';
import { portalTranslationRef } from '../language';
import { ConfirmCard } from './ConfirmCard';

const DECLINED: ConfirmResult = { confirmed: false, typed: '' };

type Title = 'run' | 'watch' | 'delete' | 'fill';

interface Tool {
  name: string;
  description: string;
  parameters: z.ZodType<any>;
  handler: (args: any, context: any) => Promise<unknown>;
}

function outcomeOf(result: any): 'done' | 'declined' | 'failed' {
  if (result?.declined) return 'declined';
  return result?.error ? 'failed' : 'done';
}

/**
 * The card of one of the portal's tools. The tool runs in here rather than in AI Assistants' own way, whose question
 * shows what the model wrote before anything checked it. This one shows what will really happen.
 */
export function cardFor(tool: Tool, title: Title) {
  return function PortalToolCard(props: ClientToolRenderProps<any, unknown>) {
    const { t } = useTranslationRef(portalTranslationRef);
    const apis = useApiHolder();
    const navigateNow = useNavigate();
    const navigate = useRef(navigateNow);
    navigate.current = navigateNow;
    const [question, setQuestion] = useState<{
      request: ConfirmRequest;
      answer: (result: ConfirmResult) => void;
    }>();

    const { progress } = useAnswer(props, signal => {
      const confirm = (request: ConfirmRequest) =>
        new Promise<ConfirmResult>(resolve => {
          // Nothing is made or deleted for a turn the user has stopped.
          if (signal.aborted) {
            resolve(DECLINED);
            return;
          }
          const answer = (result: ConfirmResult) => {
            setQuestion(undefined);
            resolve(result);
          };
          signal.addEventListener('abort', () => answer(DECLINED));
          collapseScreens(); // an enlarged screen would lie on top
          setQuestion({ request, answer });
        });
      return callTool(tool, props.args, {
        apis,
        confirm,
        navigate: (path: string) => {
          if (signal.aborted) return;
          collapseScreens();
          navigate.current(path);
        },
      });
    });

    if (question) return <ConfirmCard {...question} />;
    let state = '…';
    if (props.result !== undefined) {
      state = ` — ${t(`tools.${outcomeOf(props.result)}`)}`;
    } else if (progress === 'stopped') {
      state = ` — ${t('tools.stopped')}`;
    }
    return (
      <p role="status" style={{ margin: '4px 0', opacity: 0.75 }}>
        {t(`tools.${title}`)}
        {state}
      </p>
    );
  };
}

const NAMES: Record<string, string> = {
  run_template: 'templates__run',
  watch_task: 'templates__watch',
  delete_repository: 'repositories__delete',
  fill_template_form: 'templates__fill_form',
};

function adapt(
  tool: Tool,
  title: Title,
  attributes: AssistantClientTool['attributes'],
): AssistantClientTool<any, unknown> {
  const { $schema, ...inputSchema } = z.toJSONSchema(tool.parameters, {
    io: 'input',
  }) as any;
  return {
    name: NAMES[tool.name],
    description: tool.description.replace(
      /\b(run_template|watch_task|delete_repository|fill_template_form)\b/g,
      name => NAMES[name],
    ),
    inputSchema,
    attributes,
    render: cardFor(tool, title),
  };
}

/** What only this portal's assistant can do. Their names are also in backend-assistant's definition.ts. */
export const portalTools = [
  adapt(runTemplate, 'run', { readOnly: false }),
  adapt(watchTask, 'watch', { readOnly: true }),
  adapt(deleteRepository, 'delete', { readOnly: false, destructive: true }),
  adapt(fillTemplateForm, 'fill', { readOnly: true }),
];
