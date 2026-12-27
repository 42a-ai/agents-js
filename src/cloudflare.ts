/**
 * Cloudflare Workers, in front of your site (route `www.example.com/*`, failure mode Fail open).
 *
 *   // src/index.ts
 *   import { withAgents } from '@42a/agents/cloudflare';
 *   export default withAgents({ key: 'your-key' });
 *
 * With a Worker of your own, wrap it: `export default withAgents({ key: 'your-key' }, yourWorker)`.
 */
import { reportAgentPage, type AgentsOptions } from './core.js';

export interface ExecutionContextLike {
  waitUntil(promise: Promise<unknown>): void;
}

export interface WorkerLike<Env = unknown> {
  fetch(request: Request, env: Env, ctx: ExecutionContextLike): Response | Promise<Response>;
}

/** A Worker that tracks agents, then answers with `worker`, or else passes the request on to your origin. */
export function withAgents<Env = unknown>(options: AgentsOptions, worker?: WorkerLike<Env>): WorkerLike<Env> {
  return {
    fetch(request, env, ctx) {
      const sent = reportAgentPage(request, options);
      if (sent) ctx.waitUntil(sent);
      return worker ? worker.fetch(request, env, ctx) : fetch(request);
    },
  };
}
