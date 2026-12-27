/**
 * Next.js middleware (also Vercel Routing Middleware, which has the same shape).
 *
 *   // middleware.ts
 *   import { agentsMiddleware } from '@42a/agents/next';
 *   export default agentsMiddleware({ key: 'your-key' });
 *
 * Already have a middleware? Call `trackAgents(request, event, options)` at its top.
 */
import { reportAgentPage, type AgentsOptions, type RequestLike } from './core.js';

/** The `waitUntil` that Next.js passes as `event` and Vercel as `context`. */
export interface WaitUntil {
  waitUntil(promise: Promise<unknown>): void;
}

/** Sends the request on if a personal agent made it. Returns nothing, so your middleware goes on as before. */
export function trackAgents(request: RequestLike, event: WaitUntil | undefined, options: AgentsOptions): void {
  const sent = reportAgentPage(request, options);
  if (sent && event?.waitUntil) event.waitUntil(sent);
}

/** A whole middleware that only tracks agents and lets every request through. */
export function agentsMiddleware(options: AgentsOptions) {
  return (request: RequestLike, event?: WaitUntil): undefined => {
    trackAgents(request, event, options);
    return undefined;
  };
}
