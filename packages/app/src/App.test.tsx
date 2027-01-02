import { readFileSync } from 'fs';
import { resolve } from 'path';
import { ConfigReader } from '@backstage/config';
import { createApp } from '@backstage/frontend-defaults';
import { JsonObject } from '@backstage/types';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { DateTime } from 'luxon';
import { dependencies } from '../package.json';
import { parse } from 'yaml';
import { features } from './App';

// The names, language and options the deployed app has. A misspelt extension id fails here.
const shared = parse(
  readFileSync(resolve(__dirname, '../../../app-config.yaml'), 'utf8'),
);

// What the build does for `app.packages: all`: register every frontend plugin in package.json. Without this the
// app under test has no plugins, and a missing dependency between them only shows after signing in.
function discoverPlugins() {
  const modules = Object.keys(dependencies).flatMap(name => {
    // Read as a file: not every package lets it be required
    const pkg = JSON.parse(
      readFileSync(
        resolve(__dirname, '../../../node_modules', name, 'package.json'),
        'utf8',
      ),
    );
    if (!/^frontend-plugin(-module)?$/.test(pkg.backstage?.role ?? '')) {
      return [];
    }
    const paths = pkg.exports?.['./alpha'] ? [name, `${name}/alpha`] : [name];
    return paths.map(path => ({ name, default: require(path).default }));
  });
  (window as any)['__@backstage/discovered__'] = { modules };
  return modules.length;
}

// A fresh app each time: an app keeps the config it first loaded.
function renderAt(path: string, extensions: object[], assistants = false) {
  window.history.pushState({}, '', path);
  const config = new ConfigReader({
    app: {
      title: 'Test',
      baseUrl: 'http://localhost',
      packages: shared.app.packages,
      extensions: [...shared.app.extensions, ...extensions],
    },
    organization: shared.organization,
    portal: { assistants },
    backend: { baseUrl: 'http://localhost:7007' },
  } as JsonObject);
  const app = createApp({
    features,
    advanced: { configLoader: async () => ({ config }) },
  });
  return render(app.createRoot());
}

const assistantsStatus = {
  assistants: [
    {
      id: 'portal',
      title: '어시스턴트',
      isDefault: true,
      defaultModel: 'a:m',
      tools: [],
    },
  ],
  models: [{ id: 'a:m', provider: 'a', model: 'm' }],
  defaultModel: 'a:m',
  defaultAssistant: 'portal',
  requireApproval: ['read_current_page'],
};

describe('App', () => {
  beforeAll(() => {
    expect(discoverPlugins()).toBeGreaterThan(5);
    window.fetch = jest.fn(
      async (input: any) =>
        new Response(
          JSON.stringify(
            /announcements\/(categories|tags)/.test(String(input.url ?? input))
              ? []
              : {
                  items: [],
                  totalItems: 0,
                  facets: {},
                  pageInfo: {},
                  results: [],
                },
          ),
          { headers: { 'content-type': 'application/json' } },
        ),
    ) as any;
  });
  afterEach(() => {
    cleanup();
    window.localStorage.removeItem('language');
  });

  it('asks for GitHub sign-in first', async () => {
    renderAt('/', []);
    expect(
      await screen.findByText(
        /구성원만 로그인할 수 있습니다/,
        {},
        { timeout: 20000 },
      ),
    ).toBeInTheDocument();
  }, 60000);

  // Without a sign-in page the app starts as a signed-in guest.
  it.each([
    '/',
    '/catalog',
    '/tech-radar',
    '/create',
    '/create/tasks',
    '/settings',
    '/search',
    '/api-docs',
    '/catalog-graph',
    '/catalog-import',
  ])(
    'shows %s after signing in',
    async path => {
      const { container } = renderAt(path, [{ 'sign-in-page:app': false }]);
      await screen.findByText('설정', {}, { timeout: 20000 });
      await new Promise(resolve => setTimeout(resolve, 1500));
      expect(container.ownerDocument.body.textContent).not.toMatch(
        /No API factory available|Error in |Error:|선택한 항목 없음/,
      );
    },
    60000,
  );

  // Whatever is still Korean here was written without a translation, or a title in app-config.yaml.
  it.each([
    ['/', 'Repositories and sites'],
    ['/catalog', 'caldova-kr Catalog'],
    ['/tech-radar', 'What we use, and what we are looking at'],
    ['/create', 'Template editor'],
    ['/create/tasks', 'Task ID'],
    ['/create/editor', 'Template editor'],
    ['/settings', 'Theme'],
    ['/search', 'Search'],
    ['/api-docs', 'APIs'],
    ['/catalog-graph', 'Nothing in the catalog is related yet.'],
    [
      '/catalog-graph?rootEntityRefs[]=component:default/a',
      'Click to change active node',
    ],
    ['/catalog-import', 'Register an existing component'],
    ['/announcements', 'No announcements found.'],
  ])(
    'shows %s in English',
    async (path, content) => {
      window.localStorage.setItem('language', 'en');
      renderAt(path, [{ 'sign-in-page:app': false }]);
      await screen.findByText('Settings', {}, { timeout: 20000 });
      const main = () => {
        const page = document.body.cloneNode(true) as HTMLElement;
        page.querySelector('nav')?.remove();
        return page.textContent;
      };
      // However long that takes: the image is built on slow machines.
      await waitFor(() => expect(main()).toContain(content), {
        timeout: 20000,
      });
      await new Promise(done => setTimeout(done, 500)); // what comes after it
      expect(main()).not.toMatch(
        /No API factory available|Error in |Error:|No entity selected/,
      );
      expect(document.documentElement.lang).toBe('en');
      const named = ['aria-label', 'title', 'placeholder'].flatMap(name =>
        [...document.querySelectorAll(`[${name}]`)].map(e =>
          e.getAttribute(name),
        ),
      );
      const words = [document.body.textContent, ...named].join('\n');
      expect(words.match(/.{0,20}[가-힣]+.{0,20}/g)).toBeNull();
    },
    60000,
  );

  it('switches the language in the settings, titles too, and keeps it', async () => {
    renderAt('/settings', [{ 'sign-in-page:app': false }]);
    const choose = async (from: string, to: string) => {
      fireEvent.mouseDown(
        await screen.findByText(from, {}, { timeout: 20000 }),
      );
      fireEvent.click(await screen.findByRole('option', { name: to }));
    };
    const yesterday = () => DateTime.now().minus({ days: 1 }).toRelative();
    await screen.findByText('한국어', {}, { timeout: 20000 });
    expect(yesterday()).toBe('1일 전');
    await choose('한국어', 'English');
    expect(yesterday()).toBe('1 day ago'); // before anything is drawn again
    expect(await screen.findByText('Relations')).toBeInTheDocument();
    expect(screen.queryByText('관계도')).not.toBeInTheDocument();
    expect(window.localStorage.getItem('language')).toBe('en');
    await choose('English', '한국어');
    expect(await screen.findByText('관계도')).toBeInTheDocument();
  }, 60000);

  it('keeps the menu in the same order in every language, with one assistant', async () => {
    const answer = window.fetch;
    window.fetch = jest.fn(async (input: any, init: any) => {
      const url = String(input.url ?? input);
      return url.endsWith('/api/assistants/status')
        ? Response.json(assistantsStatus)
        : answer(input, init);
    }) as any;
    try {
      const menu = async (language: string, settings: string) => {
        window.localStorage.setItem('language', language);
        renderAt('/catalog', [{ 'sign-in-page:app': false }], true);
        await screen.findByText(settings, {}, { timeout: 20000 });
        const links = [...document.querySelectorAll('nav a[href]')].map(link =>
          link.getAttribute('href'),
        );
        cleanup();
        return links;
      };
      const korean = await menu('ko', '설정');
      expect(korean.filter(href => href !== '/')).toEqual([
        '/assistants',
        '/catalog',
        '/create',
        '/tech-radar',
        '/api-docs',
        '/catalog-graph',
        '/catalog-import',
        '/announcements',
        '/settings',
      ]);
      expect(await menu('en', 'Settings')).toEqual(korean);
    } finally {
      window.fetch = answer;
    }
  }, 60000);

  // The header is our own, and the catalog does not hand it the menu.
  it('shows the kind, the state and the whole menu of an entity', async () => {
    const answer = window.fetch;
    const entity = {
      apiVersion: 'backstage.io/v1alpha1',
      kind: 'Component',
      metadata: { name: 'notes', namespace: 'default' },
      spec: { type: 'website', lifecycle: 'deprecated', owner: 'x' },
    };
    window.fetch = jest.fn(async (input: any) =>
      String(input.url ?? input).endsWith('/by-name/component/default/notes')
        ? Response.json(entity)
        : answer(input),
    ) as any;
    try {
      const { container } = renderAt('/catalog/default/component/notes', [
        { 'sign-in-page:app': false },
      ]);
      const more = await screen.findByLabelText(
        '추가 작업',
        {},
        { timeout: 20000 },
      );
      const header = container.querySelector<HTMLElement>('.portal-entity')!;
      expect(header).toHaveAttribute('data-look', 'website');
      const state = within(header).getByText('deprecated');
      expect(state.previousElementSibling?.className).toMatch(/dot-danger/);
      fireEvent.click(more);
      expect(
        (await screen.findAllByRole('menuitem')).map(item => item.textContent),
      ).toEqual(
        expect.arrayContaining(['등록 해제', '항목 상세 데이터', '주소 복사']),
      );
    } finally {
      window.fetch = answer;
    }
  }, 60000);

  it('asks AI Assistants from the home page, where that is the assistant', async () => {
    const answer = window.fetch;
    const asked: any[] = [];
    window.fetch = jest.fn(async (input: any, init: any) => {
      const url = String(input.url ?? input);
      if (!url.includes('/api/assistants/')) return answer(input, init);
      if (url.endsWith('/status')) {
        return Response.json(assistantsStatus);
      }
      if (
        url.endsWith('/threads') &&
        (init?.method ?? input.method) === 'POST'
      ) {
        return Response.json({ id: 't1', title: 'x' }, { status: 201 });
      }
      if (url.endsWith('/chat')) {
        asked.push(JSON.parse(init?.body ?? (await input.text())));
        const parts = [
          { type: 'start', messageId: 'm1' },
          { type: 'text-start', id: '0' },
          {
            type: 'text-delta',
            id: '0',
            delta:
              '![A picture](https://camo.githubusercontent.com/x)\n\n```mermaid\nflowchart LR\nA@{ img: "https://camo.githubusercontent.com/y" }\n```\n',
          },
          { type: 'text-end', id: '0' },
          { type: 'finish' },
        ];
        return new Response(
          [...parts.map(part => JSON.stringify(part)), '[DONE]']
            .map(data => `data: ${data}\n\n`)
            .join(''),
          {
            headers: {
              'content-type': 'text/event-stream',
              'x-vercel-ai-ui-message-stream': 'v1',
            },
          },
        );
      }
      return Response.json({ threads: [], messages: [] });
    }) as any;
    try {
      renderAt('/', [{ 'sign-in-page:app': false }], true);
      const box = await screen.findByLabelText(
        '어시스턴트에게 묻기',
        {},
        { timeout: 20000 },
      );
      expect(screen.getAllByText('어시스턴트')).toHaveLength(1); // in the menu
      await screen.findByLabelText('Ask an assistant', {}, { timeout: 10000 });
      fireEvent.change(box, { target: { value: '무엇이 있어?' } });
      fireEvent.submit(box);
      await waitFor(() => expect(asked).toHaveLength(1), { timeout: 20000 });
      expect(JSON.stringify(asked[0].messages)).toContain('무엇이 있어?');
      expect(Object.keys(asked[0].tools)).toEqual(
        expect.arrayContaining(['ui__show_screen', 'templates__run']),
      );
      // The patch in .yarn/patches: nothing in an answer is loaded from elsewhere
      expect(
        await screen.findByRole(
          'link',
          { name: 'A picture' },
          { timeout: 10000 },
        ),
      ).toHaveAttribute('href', 'https://camo.githubusercontent.com/x');
      expect(await screen.findByText(/flowchart LR/)).toBeInTheDocument();
      expect(document.querySelector('img[src*="camo"]')).toBeNull();
    } finally {
      window.fetch = answer;
    }
  }, 60000);

  it('shows what was registered by hand on the home page too', async () => {
    const answer = window.fetch;
    window.fetch = jest.fn(async (input: any, init: any) =>
      String(input.url ?? input).includes('/entities/by-query')
        ? Response.json({
            items: [
              {
                apiVersion: 'backstage.io/v1alpha1',
                kind: 'Component',
                metadata: {
                  name: 'my-site',
                  namespace: 'team',
                  title: '우리 팀 사이트',
                  links: [{ url: 'https://example.com', title: '사이트' }],
                },
                spec: { type: 'website' },
              },
            ],
            totalItems: 1,
            pageInfo: {},
          })
        : answer(input, init),
    ) as any;
    try {
      renderAt('/', [{ 'sign-in-page:app': false }]);
      const [card] = await screen.findAllByRole(
        'link',
        { name: '우리 팀 사이트' },
        { timeout: 20000 },
      );
      expect(card).toHaveAttribute('href', '/catalog/team/component/my-site');
      expect(screen.getByRole('link', { name: /^사이트/ })).toHaveAttribute(
        'href',
        'https://example.com',
      );
    } finally {
      window.fetch = answer;
    }
  }, 60000);

  it('shows the contributors and checks of a repository', async () => {
    const plain = window.fetch;
    const answers: [RegExp, unknown][] = [
      [/\/ancestry$/, { rootEntityRef: 'component:default/notes', items: [] }],
      [
        /\/entities\/by-name\/component\/default\/notes/,
        {
          apiVersion: 'backstage.io/v1alpha1',
          kind: 'Component',
          metadata: {
            name: 'notes',
            namespace: 'default',
            annotations: {
              'github.com/project-slug': 'caldova-kr/notes',
              'backstage.io/source-location':
                'url:https://github.com/caldova-kr/notes/tree/main/',
            },
          },
          spec: {
            type: 'website',
            lifecycle: 'production',
            owner: 'group:default/caldova-kr',
          },
        },
      ],
      [
        /\/api\/auth\/github\/refresh/,
        {
          providerInfo: { accessToken: 'token', scope: 'read:user' },
          profile: {},
        },
      ],
      [
        /\/repos\/caldova-kr\/notes\/contributors/,
        [{ id: 1, login: 'octocat', avatar_url: 'https://a.test/1' }],
      ],
      [
        /\/checks\/run\/default\/component\/notes/i,
        [
          {
            check: {
              id: 'license',
              type: 'json-rules-engine',
              name: '라이선스',
              description: '설명',
              factIds: [],
            },
            facts: {},
            result: false,
          },
        ],
      ],
    ];
    window.fetch = jest.fn(async (input: any, init: any) => {
      const url = String(input.url ?? input);
      if (url.includes('/api/readme/')) {
        return new Response('> [!NOTE]\n> Read this.', {
          headers: { 'content-type': 'text/markdown' },
        });
      }
      const answer = answers.find(([pattern]) => pattern.test(url));
      return answer
        ? new Response(JSON.stringify(answer[1]), {
            headers: { 'content-type': 'application/json' },
          })
        : plain(input, init);
    }) as any;
    try {
      renderAt('/catalog/default/component/notes', [
        { 'sign-in-page:app': false },
      ]);
      const wait = { timeout: 20000 };
      expect(
        await screen.findByRole('img', { name: 'octocat' }, wait),
      ).toHaveAttribute('src', 'https://a.test/1');
      expect(
        await screen.findByText('리포지토리 점검', {}, wait),
      ).toBeInTheDocument();
      expect(await screen.findByText('라이선스', {}, wait)).toBeInTheDocument();
      expect(screen.queryByText('GitHub Insights')).not.toBeInTheDocument();

      expect(await screen.findByText('참고', {}, wait)).toBeInTheDocument();
      cleanup();
      window.localStorage.setItem('language', 'en');
      renderAt('/catalog/default/component/notes', [
        { 'sign-in-page:app': false },
      ]);
      expect(await screen.findByText('Note', {}, wait)).toBeInTheDocument();
      expect(await screen.findByText('License', {}, wait)).toBeInTheDocument();
    } finally {
      window.fetch = plain;
    }
  }, 60000);

  it('folds the menu, and keeps it folded on the next visit', async () => {
    const signedIn = [{ 'sign-in-page:app': false }];
    const wait = { timeout: 20000 };
    renderAt('/', signedIn);
    fireEvent.click(await screen.findByLabelText('메뉴 접기', {}, wait));
    expect(await screen.findByLabelText('메뉴 펼쳐 두기')).toBeInTheDocument();
    for (const home of screen.getAllByLabelText('홈')) {
      expect(home).toHaveAttribute('href', '/');
    }
    cleanup();

    renderAt('/', signedIn);
    fireEvent.click(await screen.findByLabelText('메뉴 펼쳐 두기', {}, wait));
    expect(await screen.findByLabelText('메뉴 접기')).toBeInTheDocument();
  }, 60000);
});
