import type { LoggerService } from '@backstage/backend-plugin-api';
import type { RequestHandler } from 'express';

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
const PATH =
  /^\/api\/[a-z-]+\/\.backstage\/actions\/v1\/actions(?:\/([^/]+)\/invoke)?$/;

function subjectOf(authorization: string | undefined): unknown {
  const token = /^Bearer\s+(\S+)$/i.exec(authorization ?? '')?.[1];
  try {
    const [header, payload] = (token ?? '')
      .split('.', 2) // not the signature, which is no JSON
      .map(part => JSON.parse(Buffer.from(part, 'base64url').toString()));
    return header.typ === 'vnd.backstage.plugin' ? payload.sub : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Backstage trusts its plugins with everything, permissions aside. The assistant runs in a backend of its own and
 * needs very little, so tokens it signs are good for reading through those actions only. The signature is checked
 * later: a token that names another plugin to get past this fails there, for want of that plugin's key.
 */
export function limitAssistant(
  logger: Pick<LoggerService, 'warn'>,
): RequestHandler {
  return (req, res, next) => {
    if (subjectOf(req.headers.authorization) !== 'assistant') {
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
