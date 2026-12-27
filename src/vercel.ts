/**
 * Vercel Routing Middleware, for any framework.
 *
 *   // middleware.ts
 *   import { agentsMiddleware } from '@42a/agents/vercel';
 *   export default agentsMiddleware({ key: 'your-key' });
 */
export { agentsMiddleware, trackAgents } from './next.js';
export type { WaitUntil } from './next.js';
