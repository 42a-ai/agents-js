/**
 * Hono, on any runtime.
 *
 *   import { agents } from '@42a/agents/hono';
 *   app.use(agents({ key: 'your-key' }));
 */
import { reportAgentPage, type AgentsOptions, type RequestLike } from './core.js';

export interface HonoContextLike {
  req: { raw: RequestLike };
  readonly executionCtx: { waitUntil(promise: Promise<unknown>): void };
}

export function agents(options: AgentsOptions) {
  return async (c: HonoContextLike, next: () => Promise<void>): Promise<void> => {
    const sent = reportAgentPage(c.req.raw, options);
    if (sent) {
      try {
        c.executionCtx.waitUntil(sent);
      } catch {
        // Node and Bun have no execution context: the send finishes on its own.
      }
    }
    await next();
  };
}
