import { PolitePageFetcher } from './polite-page-fetcher.js';

describe('lector cortés', () => {
  afterEach(() => vi.unstubAllGlobals());

  const fetcherWith = (...responses: (Response | Error)[]) => {
    const calls: string[] = [];
    vi.stubGlobal('fetch', (url: URL) => {
      calls.push(url.pathname);
      if (url.pathname === '/robots.txt')
        return Promise.resolve(new Response('', { status: 404 }));
      const next = responses.shift()!;
      return next instanceof Error
        ? Promise.reject(next)
        : Promise.resolve(next);
    });
    return { pages: new PolitePageFetcher(0, 1000, 0), calls };
  };

  it('reintenta una vez cuando la página falla por un momento', async () => {
    const { pages, calls } = fetcherWith(
      new Response('', { status: 503 }),
      new Response('ok'),
    );
    await expect(pages.text('https://example.org/becas')).resolves.toBe('ok');
    expect(calls.filter((path) => path === '/becas')).toHaveLength(2);
  });

  it('reintenta tras un error de red y falla si vuelve a fallar', async () => {
    const { pages } = fetcherWith(
      new Error('timeout'),
      new Response('', { status: 502 }),
    );
    await expect(pages.text('https://example.org/becas')).rejects.toThrow(
      'respondió 502',
    );
  });

  it('no reintenta un 404', async () => {
    const { pages, calls } = fetcherWith(
      new Response('', { status: 404 }),
      new Response('ok'),
    );
    await expect(pages.text('https://example.org/becas')).rejects.toThrow(
      'respondió 404',
    );
    expect(calls.filter((path) => path === '/becas')).toHaveLength(1);
  });
});
