import type { LoggerService } from '@backstage/backend-plugin-api';
import type { Request, RequestHandler } from 'express';

const HEALTH = /^\/\.backstage\/health\/v1\/(readiness|liveness)$/;

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

/**
 * The backend's plugins call each other over localhost. Judged by the connection itself, never by req.ip, which
 * follows X-Forwarded-For; the ingress always adds that header, so anything carrying it came from outside.
 */
function isOwnCall(req: Request): boolean {
  return (
    LOOPBACK.has(req.socket.remoteAddress ?? '') &&
    req.headers['x-forwarded-for'] === undefined
  );
}

/**
 * Refuse requests that did not come through our own Front Door, and so skipped its firewall.
 *
 * The ingress only lets Front Door's address ranges in, but every Azure customer's Front Door shares those.
 * Front Door overwrites X-Azure-FDID with the id of the profile that forwarded the request.
 */
export function requireFrontDoor(
  id: string | undefined,
  logger: Pick<LoggerService, 'warn'>,
): RequestHandler {
  if (!id) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('portal.frontDoorId is required in production');
    }
    return (_req, _res, next) => next();
  }
  return (req, res, next) => {
    // The platform's own probes don't pass Front Door; they answer with a status only.
    if (
      req.headers['x-azure-fdid'] === id ||
      HEALTH.test(req.path) ||
      isOwnCall(req)
    ) {
      next();
      return;
    }
    logger.warn('refused a request that did not come through Front Door');
    res.status(403).end();
  };
}
