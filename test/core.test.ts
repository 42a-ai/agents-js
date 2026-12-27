import { describe, expect, test } from 'bun:test';
import { agentPage, agentsEndpoint, reportAgentPage } from '../src/index.js';

function req(url: string, headers: Record<string, string> = {}, method = 'GET') {
  return new Request(url, { method, headers });
}

function recorder() {
  const calls: { url: string; body: any }[] = [];
  const fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, body: JSON.parse(String(init.body)) });
    return new Response(null, { status: 202 });
  }) as unknown as typeof globalThis.fetch;
  return { calls, fetch };
}

describe('agentsEndpoint', () => {
  test('defaults to the EU edge', () => {
    expect(agentsEndpoint({ key: 'acme' })).toBe('https://edge.eu.channelized.ai/v1/acme/pap-page');
  });
  test('US region and endpoint override', () => {
    expect(agentsEndpoint({ key: 'a b', region: 'us' })).toBe('https://edge.us.channelized.ai/v1/a%20b/pap-page');
    expect(agentsEndpoint({ key: 'x', endpoint: 'https://e.test/p' })).toBe('https://e.test/p');
  });
  test('needs a key and a known region', () => {
    expect(() => agentsEndpoint({ key: '' })).toThrow();
    expect(() => agentsEndpoint({ key: 'x', region: 'ap' as never })).toThrow();
  });
});

describe('agentPage', () => {
  test('ignores requests without the header, and non page methods', () => {
    expect(agentPage(req('https://www.acme.com/'))).toBeNull();
    expect(agentPage(req('https://www.acme.com/', { 'poppy-session': 's' }, 'POST'))).toBeNull();
  });
  test('sends the header, version, method and address without the query', () => {
    expect(
      agentPage(req('https://www.acme.com/plans?email=a@b.c#x', { 'poppy-session': 'tok', 'poppy-version': '1.0' })),
    ).toEqual({ session: 'tok', version: '1.0', method: 'GET', url: 'https://www.acme.com/plans' });
  });
  test('writes the address from site when set', () => {
    const page = agentPage(req('http://10.0.0.4:3000/a', { 'poppy-session': 't' }, 'HEAD'), { site: 'www.acme.com/' });
    expect(page).toEqual({ session: 't', method: 'HEAD', url: 'https://www.acme.com/a' });
  });
  test('drops oversized values', () => {
    expect(agentPage(req('https://a.com/', { 'poppy-session': 'x'.repeat(9000) }))).toBeNull();
    expect(agentPage(req('https://a.com/' + 'p'.repeat(2100), { 'poppy-session': 't' }))).toBeNull();
    expect(agentPage(req('https://a.com/', { 'poppy-session': 't', 'poppy-version': 'v'.repeat(40) }))).toEqual({
      session: 't',
      method: 'GET',
      url: 'https://a.com/',
    });
  });
});

describe('reportAgentPage', () => {
  test('sends nothing for people', () => {
    const r = recorder();
    expect(reportAgentPage(req('https://a.com/'), { key: 'k', fetch: r.fetch })).toBeUndefined();
    expect(r.calls).toHaveLength(0);
  });
  test('posts the page to the edge', async () => {
    const r = recorder();
    await reportAgentPage(req('https://a.com/x?q=1', { 'poppy-session': 't', cookie: 'secret' }), {
      key: 'k',
      fetch: r.fetch,
    });
    expect(r.calls).toEqual([
      {
        url: 'https://edge.eu.channelized.ai/v1/k/pap-page',
        body: { session: 't', method: 'GET', url: 'https://a.com/x' },
      },
    ]);
  });
  test('never rejects, even when fetch throws or fails', async () => {
    const throws = (() => {
      throw new Error('boom');
    }) as unknown as typeof fetch;
    const rejects = (() => Promise.reject(new Error('down'))) as unknown as typeof fetch;
    const r = req('https://a.com/', { 'poppy-session': 't' });
    await expect(reportAgentPage(r, { key: 'k', fetch: throws })).resolves.toBeUndefined();
    await expect(reportAgentPage(r, { key: 'k', fetch: rejects })).resolves.toBeUndefined();
  });
});
