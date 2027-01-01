import type { LoggerService } from '@backstage/backend-plugin-api';
import type { Request, RequestHandler } from 'express';
import { decodeJwt, decodeProtectedHeader } from 'jose';

/** The actions the assistant may use, all of them read-only. The model gets no others either (assistant-backend). */
const ACTIONS = new Set([
  'catalog:get-catalog-entity',
  'catalog:get-catalog-model-description',
  'catalog:query-catalog-entities',
  'catalog:validate-entity',
  'repositories:get-repository-activity',
  'repositories:list-my-repositories',
  'scaffolder:get-scaffolder-task-logs',
  'scaffolder:list-scaffolder-actions',
  'scaffolder:list-scaffolder-tasks',
  'search:query',
]);
/** The assistant of today, AI Assistants, and the screens its answers are drawn in. All run in that other backend. */
const PLUGINS = new Set(['assistant', 'assistants', 'screens']);
/** Answers whether the person asking may do something, and does nothing. */
const AUTHORIZE = '/api/permission/authorize';
const PATH =
  /^\/api\/[a-z-]+\/\.backstage\/actions\/v1\/actions(?:\/([^/]+)\/invoke)?$/;

/**
 * Whether Backstage would take this token as one of the assistant's. Read with the library Backstage reads it with, so
 * that there is no way to write one that means something else here than there. What cannot be read counts as one.
 */
export function isAssistants(token: string): boolean {
  try {
    if (decodeProtectedHeader(token).typ !== 'vnd.backstage.plugin') {
      return false;
    }
  } catch {
    return false; // Backstage does not take it as a plugin's either
  }
  try {
    const { sub } = decodeJwt(token) as { sub?: unknown };
    return typeof sub !== 'string' || PLUGINS.has(sub);
  } catch {
    return true;
  }
}

/** Backstage looks in the header, and on some routes in a cookie. */
function tokensOf(req: Request): string[] {
  const header = /^Bearer +(\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
  const cookies = [
    ...(req.headers.cookie ?? '').matchAll(
      /backstage-auth\s*=\s*"?([^;"\s]+)/g,
    ),
  ].map(([, value]) => value);
  return [...(header ? [header] : []), ...cookies];
}

/**
 * Backstage trusts its plugins with everything, permissions aside. The assistant runs in a backend of its own and
 * needs very little, so tokens it signs are good for reading through those actions and for asking about permissions only. The signature is checked
 * later: a token that names another plugin to get past this fails there, for want of that plugin's key.
 */
export function limitAssistant(
  logger: Pick<LoggerService, 'warn'>,
): RequestHandler {
  return (req, res, next) => {
    if (!tokensOf(req).some(isAssistants)) {
      next();
      return;
    }
    if (req.method === 'POST' && req.path === AUTHORIZE) {
      next();
      return;
    }
    const match = PATH.exec(req.path);
    let action: string | undefined;
    try {
      action = match?.[1] && decodeURIComponent(match[1]);
    } catch {
      action = '?';
    }
    if (
      match &&
      (action
        ? req.method === 'POST' && ACTIONS.has(action)
        : req.method === 'GET')
    ) {
      next();
      return;
    }
    logger.warn(`refused ${req.method} ${req.path} from the assistant`);
    res.status(403).end();
  };
}
