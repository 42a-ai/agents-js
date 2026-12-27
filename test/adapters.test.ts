import { describe, expect, test } from 'bun:test';
import { agentsMiddleware, trackAgents } from '../src/next.js';
import { agentsEdgeFunction } from '../src/netlify.js';
import { withAgents } from '../src/cloudflare.js';
import { agents as hono } from '../src/hono.js';
import { agents as node } from '../src/node.js';

function setup() {
  const calls: any[] = [];
  const fetch = (async (_url: string, init: RequestInit) => {
    calls.push(JSON.parse(String(init.body)));
    return new Response(null, { status: 202 });
  }) as unknown as typeof globalThis.fetch;
  const waited: Promise<unknown>[] = [];
  const waitUntil = (p: Promise<unknown>) => void waited.push(p);
  return { calls, fetch, waited, waitUntil };
}

const agentReq = () => new Request('https://www.acme.com/p?x=1', { headers: { 'poppy-session': 't' } });
const personReq = () => new Request('https://www.acme.com/p');

describe('next / vercel', () => {
  test('hands the send to waitUntil and lets the request through', async () => {
    const s = setup();
    const mw = agentsMiddleware({ key: 'k', fetch: s.fetch });
    expect(mw(agentReq(), { waitUntil: s.waitUntil })).toBeUndefined();
    await Promise.all(s.waited);
    expect(s.calls).toEqual([{ session: 't', method: 'GET', url: 'https://www.acme.com/p' }]);
  });
  test('does nothing for people', () => {
    const s = setup();
    trackAgents(personReq(), { waitUntil: s.waitUntil }, { key: 'k', fetch: s.fetch });
    expect(s.waited).toHaveLength(0);
    expect(s.calls).toHaveLength(0);
  });
});

describe('netlify', () => {
  test('tracks then returns context.next()', async () => {
    const s = setup();
    const page = new Response('page');
    const fn = agentsEdgeFunction({ key: 'k', fetch: s.fetch });
    const res = await fn(agentReq(), { next: async () => page, waitUntil: s.waitUntil });
    expect(res).toBe(page);
    await Promise.all(s.waited);
    expect(s.calls).toHaveLength(1);
  });
});

describe('cloudflare', () => {
  test('wraps your worker', async () => {
    const s = setup();
    const page = new Response('mine');
    const worker = withAgents({ key: 'k', fetch: s.fetch }, { fetch: () => page });
    expect(await worker.fetch(agentReq(), {}, { waitUntil: s.waitUntil })).toBe(page);
    await Promise.all(s.waited);
    expect(s.calls).toHaveLength(1);
  });
});

describe('hono', () => {
  test('tracks, then next; works without an execution context', async () => {
    const s = setup();
    const mw = hono({ key: 'k', fetch: s.fetch });
    let nexted = 0;
    const ctx = {
      req: { raw: agentReq() },
      get executionCtx(): { waitUntil(p: Promise<unknown>): void } {
        throw new Error('This context has no ExecutionContext');
      },
    };
    await mw(ctx, async () => void nexted++);
    expect(nexted).toBe(1);
    await new Promise(r => setTimeout(r, 0));
    expect(s.calls).toHaveLength(1);
  });
});

describe('node', () => {
  test('builds the address from site and calls next at once', async () => {
    const s = setup();
    const mw = node({ key: 'k', site: 'https://www.acme.com', fetch: s.fetch });
    let nexted = 0;
    mw(
      {
        method: 'GET',
        originalUrl: '/shop/a?ref=x',
        headers: { host: '10.0.0.1:3000', 'poppy-session': 't', 'poppy-version': '1.0' },
      },
      {},
      () => void nexted++,
    );
    expect(nexted).toBe(1);
    await new Promise(r => setTimeout(r, 0));
    expect(s.calls).toEqual([{ session: 't', version: '1.0', method: 'GET', url: 'https://www.acme.com/shop/a' }]);
  });
  test('people pass straight through', () => {
    const s = setup();
    let nexted = 0;
    node({ key: 'k', fetch: s.fetch })(
      { method: 'GET', url: '/', headers: { host: 'a.com' } },
      {},
      () => void nexted++,
    );
    expect(nexted).toBe(1);
    expect(s.calls).toHaveLength(0);
  });
});
