# @42a/agents

See which personal agents read your website, with [Channelized](https://www.channelized.ai).

A personal agent that speaks [PAP](https://personalagentprotocol.org) (the Personal Agent Protocol) signs each page it fetches with a `Poppy-Session` header. People's browsers never send it. This package adds a small middleware in front of your site: for a request that carries the header, it sends Channelized only that header, `Poppy-Version`, the method and the address **without its query**, in the background. Every request goes on untouched, your pages never wait on it, and nothing about your human visitors leaves your server.

You'll see these visits in the Channelized console under Sessions, as verified agents.

## Install

```sh
npm i @42a/agents
```

Your company key is in the console under **Publish**. Companies in the US region add `region: 'us'`.

## Next.js

```ts
// middleware.ts
import { agentsMiddleware } from '@42a/agents/next';

export default agentsMiddleware({ key: 'your-key' });
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
```

Already have a middleware? Add one line at its top:

```ts
import { trackAgents } from '@42a/agents/next';

export function middleware(request: NextRequest, event: NextFetchEvent) {
  trackAgents(request, event, { key: 'your-key' });
  // ...your middleware
}
```

Self-hosted behind a proxy? Add `site: 'https://www.example.com'` so the address is your public one.

## Vercel (any framework)

```ts
// middleware.ts
import { agentsMiddleware } from '@42a/agents/vercel';

export default agentsMiddleware({ key: 'your-key' });
```

## Netlify

```ts
// netlify/edge-functions/agents.ts
import { agentsEdgeFunction } from '@42a/agents/netlify';

export default agentsEdgeFunction({ key: 'your-key' });
export const config = { path: '/*' };
```

## Cloudflare Workers

```ts
import { withAgents } from '@42a/agents/cloudflare';

export default withAgents({ key: 'your-key' });
```

Add the route `www.example.com/*` to the Worker and set its failure mode to **Fail open**. To keep a Worker of your own, wrap it: `withAgents({ key: 'your-key' }, yourWorker)`.

## Hono

```ts
import { agents } from '@42a/agents/hono';

app.use(agents({ key: 'your-key' }));
```

## Express, Connect and Node

```ts
import { agents } from '@42a/agents/node';

app.use(agents({ key: 'your-key', site: 'https://www.example.com' }));
```

Needs Node 18 or later. Set `site`, since most Node servers sit behind a proxy.

## Anything else

```ts
import { reportAgentPage } from '@42a/agents';

const sent = reportAgentPage(request, { key: 'your-key' }); // undefined for people
if (sent) waitUntil(sent); // the send never rejects
```

`request` is anything with `method`, `url` and `headers.get()`, such as a standard `Request`.

## Options

| Option     | Default            | What it does                                     |
| ---------- | ------------------ | ------------------------------------------------ |
| `key`      | (required)         | Your company key.                                |
| `region`   | `'eu'`             | `'eu'` or `'us'`: the region your company is in. |
| `site`     | the request origin | Your public address, for servers behind a proxy. |
| `endpoint` |                    | Sends pages to another address (for testing).    |
| `fetch`    | global `fetch`     | Your own `fetch` (for testing).                  |

## What is sent

Only for requests with a `Poppy-Session` header, and only `GET` and `HEAD`:

```json
{
  "session": "<Poppy-Session>",
  "version": "<Poppy-Version>",
  "method": "GET",
  "url": "https://www.example.com/pricing"
}
```

No cookies, no other headers, no query string, no body. Channelized checks the signed session against the agent's PAP keys and drops anything that doesn't verify. Pages you excluded under Data collection in the console are dropped too.

## License

MIT
