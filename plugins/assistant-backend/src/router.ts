import { AsyncLocalStorage } from 'node:async_hooks';
import type {
  BackstageCredentials,
  BackstageUserPrincipal,
  HttpAuthService,
  LoggerService,
} from '@backstage/backend-plugin-api';
import type { ActionsService } from '@backstage/backend-plugin-api/alpha';
import {
  BuiltInAgent,
  CopilotRuntime,
  InMemoryAgentRunner,
} from '@copilotkit/runtime/v2';
import { createCopilotExpressHandler } from '@copilotkit/runtime/v2/express';
import type { LanguageModel } from 'ai';
import { NextFunction, Request, Response, Router } from 'express';
import { promptFor } from './prompt';
import { readOnlyTools } from './tools';

export const AGENT = 'portal';

type User = BackstageCredentials<BackstageUserPrincipal>;

export interface RouterOptions {
  httpAuth: HttpAuthService;
  actions: ActionsService;
  logger: LoggerService;
  model: LanguageModel | undefined;
  organization: string;
  basePath: string;
  maxSteps?: number;
  reasoningEffort?: string;
  turnsPerTenMinutes?: number;
}

/**
 * What the panel uses of CopilotKit's routes. The others are closed: one of them runs the model as well (/suggest),
 * and CopilotKit does not mind a slash at the end, so the path is matched as a whole.
 */
const ROUTES: Array<[string, RegExp]> = [
  ['GET', /^\/copilotkit\/info$/],
  ['POST', /^\/copilotkit\/agent\/portal\/(run|connect)$/],
  ['POST', /^\/copilotkit\/agent\/portal\/stop\/[\w-]{1,128}$/],
];
const RUN = '/copilotkit/agent/portal/run';

/** CopilotKit takes letters, digits and a few signs as an id, and an entity ref has a slash. */
export const toUserId = (userRef: string) =>
  `u-${Buffer.from(userRef.toLocaleLowerCase('en-US')).toString('base64url')}`;

export function createLimiter(limit: number, now = Date.now) {
  const started = new Map<string, number[]>();
  return (user: string): boolean => {
    const since = now() - 10 * 60_000;
    for (const [key, times] of started) {
      if (times[times.length - 1] < since) started.delete(key);
    }
    const recent = (started.get(user) ?? []).filter(time => time >= since);
    if (recent.length >= limit) return false;
    started.set(user, [...recent, now()]);
    return true;
  };
}

function notConfigured() {
  return new BuiltInAgent({
    type: 'custom',
    factory: async function* answer(): AsyncGenerator<any> {
      const messageId = `m-${Date.now()}`;
      yield { type: 'TEXT_MESSAGE_START', messageId, role: 'assistant' };
      yield {
        type: 'TEXT_MESSAGE_CONTENT',
        messageId,
        delta:
          '아직 연결된 모델이 없습니다. 관리자가 assistant.endpoint 를 설정하면 쓸 수 있습니다.\n\nNo model is connected yet. An administrator has to set assistant.endpoint.',
      };
      yield { type: 'TEXT_MESSAGE_END', messageId };
    },
  });
}

export function createRouter(options: RouterOptions): Router {
  const { httpAuth, actions, logger, model } = options;
  const allowed = createLimiter(options.turnsPerTenMinutes ?? 120);
  // Who is asking, as Backstage verified it. Nothing the browser says about that is read.
  const asking = new AsyncLocalStorage<User>();
  const current = (): User => {
    const user = asking.getStore();
    if (!user) throw new Error('No signed-in user');
    return user;
  };

  const runtime = new CopilotRuntime({
    runner: new InMemoryAgentRunner(),
    openGenerativeUI: true,
    // Without this anyone who knows a conversation's id can read, continue and stop it.
    identifyUser: () => {
      const { userEntityRef } = current().principal;
      return { id: toUserId(userEntityRef), name: userEntityRef };
    },
    agents: async ({ request }) => {
      if (!model) return { [AGENT]: notConfigured() };
      const user = current();
      const running = new URL(request.url).pathname.endsWith(RUN);
      return {
        [AGENT]: new BuiltInAgent({
          model,
          maxSteps: options.maxSteps ?? 12,
          prompt: promptFor({
            userRef: user.principal.userEntityRef,
            organization: options.organization,
            now: new Date(),
          }),
          tools: running ? await readOnlyTools(actions, user) : [],
          // Do not keep the conversation at the model's side.
          providerOptions: {
            openai: {
              store: false,
              reasoningEffort: options.reasoningEffort ?? 'low',
            },
          },
        }),
      };
    },
  });

  const router = Router();
  router.use(async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await httpAuth.credentials(req, { allow: ['user'] });
      const { userEntityRef } = user.principal;
      if (
        !ROUTES.some(([m, path]) => m === req.method && path.test(req.path))
      ) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      if (req.path === RUN && !allowed(userEntityRef)) {
        logger.warn(`${userEntityRef} reached the limit of turns`);
        res.status(429).json({ error: 'Too many questions, try again later' });
        return;
      }
      // Backstage compresses replies, which holds a streamed one back until it is complete.
      req.headers['accept-encoding'] = 'identity';
      asking.run(user, next);
    } catch (error) {
      next(error);
    }
  });
  router.use(
    createCopilotExpressHandler({
      runtime,
      basePath: options.basePath,
      cors: false, // Backstage does that
    }),
  );
  return router;
}
