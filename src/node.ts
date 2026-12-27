/**
 * Express, Connect, Fastify (with @fastify/middie) and plain Node servers. Needs Node 18 or later.
 *
 *   import { agents } from '@42a/agents/node';
 *   app.use(agents({ key: 'your-key', site: 'https://www.example.com' }));
 *
 * Set `site` when you run behind a proxy or load balancer, as most Node servers do.
 */
import { reportAgentPage, type AgentsOptions } from './core.js';

export interface IncomingLike {
  method?: string;
  url?: string;
  originalUrl?: string;
  headers: Record<string, string | string[] | undefined>;
  /** Express sets this, following its `trust proxy` setting. */
  protocol?: string;
  socket?: object;
}

function header(req: IncomingLike, name: string): string | null {
  const value = req.headers[name];
  return Array.isArray(value) ? (value[0] ?? null) : (value ?? null);
}

/** Sends the request on if a personal agent made it. */
export function trackAgents(req: IncomingLike, options: AgentsOptions): void {
  if (!header(req, 'poppy-session')) return;
  const path = req.originalUrl ?? req.url ?? '/';
  const host = header(req, 'host') ?? 'localhost';
  const scheme = req.protocol ?? ((req.socket as { encrypted?: boolean } | undefined)?.encrypted ? 'https' : 'http');
  let url: string;
  try {
    url = new URL(path, `${scheme}://${host}`).toString();
  } catch {
    return;
  }
  void reportAgentPage({ method: req.method ?? 'GET', url, headers: { get: name => header(req, name) } }, options);
}

/** Middleware for `app.use`: tracks agents and calls `next` right away. */
export function agents(options: AgentsOptions) {
  return (req: IncomingLike, _res: unknown, next: (err?: unknown) => void): void => {
    try {
      trackAgents(req, options);
    } catch {
      // Never let tracking break a page.
    }
    next();
  };
}
