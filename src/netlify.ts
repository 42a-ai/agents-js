/**
 * Netlify Edge Functions.
 *
 *   // netlify/edge-functions/agents.ts
 *   import { agentsEdgeFunction } from '@42a/agents/netlify';
 *   export default agentsEdgeFunction({ key: 'your-key' });
 *   export const config = { path: '/*' };
 */
import { reportAgentPage, type AgentsOptions, type RequestLike } from './core.js';

export interface NetlifyContext {
  next(): Promise<Response>;
  waitUntil?(promise: Promise<unknown>): void;
}

export function agentsEdgeFunction(options: AgentsOptions) {
  return (request: Request & RequestLike, context: NetlifyContext): Promise<Response> => {
    const sent = reportAgentPage(request, options);
    if (sent && context.waitUntil) context.waitUntil(sent);
    return context.next();
  };
}
