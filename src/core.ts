/**
 * The part every adapter shares. A personal agent (PAP 1.0, https://personalagentprotocol.org) that fetches one of
 * your pages with its own HTTP client, not a browser, signs the request with a `Poppy-Session` header. People's
 * browsers never send it. For a request that carries it, we send Channelized only that header, `Poppy-Version`, the
 * method and the address without its query, in the background. Every request goes on untouched, the page never
 * waits on us, and a failure on our side never reaches your visitors.
 */

export interface AgentsOptions {
  /** Your company key, as shown in the console under Publish. */
  key: string;
  /** Your main website, such as `https://www.example.com`. Set it when your server sits behind a proxy and sees its
   * own address instead of the public one. Defaults to the request's own origin. */
  site?: string;
  /** Overrides the address pages are sent to (for testing). */
  endpoint?: string;
  /** Overrides `fetch` (for testing). */
  fetch?: typeof fetch;
}

/** The fields of a request we read: the method, the address and two headers. */
export interface RequestLike {
  method: string;
  url: string;
  headers: { get(name: string): string | null };
}

const MAX_SESSION = 8_192;
const MAX_VERSION = 32;
const MAX_URL = 2_048;
const TIMEOUT_MS = 2_000;

/** Where pages go: the edge's `pap-page` route for your company, whatever its region. */
export function agentsEndpoint(options: AgentsOptions): string {
  if (options.endpoint) return options.endpoint;
  if (!options.key) throw new Error('@42a/agents: `key` is required');
  // One address for every region: the edge passes a page on to the company's own region.
  return `https://edge.eu.channelized.ai/v1/${encodeURIComponent(options.key)}/pap-page`;
}

/** What we send for a request, or null when it isn't a personal agent's page fetch. */
export function agentPage(
  request: RequestLike,
  options: Pick<AgentsOptions, 'site'> = {},
): { session: string; version?: string; method: 'GET' | 'HEAD'; url: string } | null {
  const session = request.headers.get('poppy-session');
  if (!session || session.length > MAX_SESSION) return null;
  const method = request.method.toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') return null;
  let url: URL;
  try {
    url = new URL(request.url);
  } catch {
    return null;
  }
  const origin = options.site ? siteOrigin(options.site) : url.origin;
  const address = origin + url.pathname;
  if (address.length > MAX_URL) return null;
  const version = request.headers.get('poppy-version');
  return {
    session,
    ...(version && version.length <= MAX_VERSION ? { version } : {}),
    method,
    url: address,
  };
}

/**
 * Sends a personal agent's page fetch to Channelized. Returns the send, to hand to your platform's `waitUntil`, or
 * undefined when the request isn't one (nothing is sent). The send never rejects.
 */
export function reportAgentPage(request: RequestLike, options: AgentsOptions): Promise<void> | undefined {
  const page = agentPage(request, options);
  if (!page) return undefined;
  const send = options.fetch ?? fetch;
  try {
    return send(agentsEndpoint(options), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(page),
      signal:
        typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? AbortSignal.timeout(TIMEOUT_MS) : undefined,
    }).then(
      () => undefined,
      () => undefined,
    );
  } catch {
    return Promise.resolve();
  }
}

function siteOrigin(site: string): string {
  const withScheme = /^https?:\/\//i.test(site) ? site : `https://${site}`;
  return new URL(withScheme).origin;
}
