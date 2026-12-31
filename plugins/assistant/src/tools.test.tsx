import { mockApis, TestApiProvider } from '@backstage/frontend-test-utils';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { defineAssistantTool } from '@internal/plugin-assistant-react';
import { z } from 'zod';
import { callTool } from './callTool';
import { useConfirm } from './ConfirmDialog';
import { languageOf } from './GeneratedScreen';
import { fillTemplateForm, openPage, readPage } from './tools';

const context = () => ({
  apis: { get: jest.fn() } as any,
  navigate: jest.fn(),
  confirm: jest.fn(),
  conversation: { internal: false, askedByScreen: false },
});

describe('screen tools', () => {
  it.each([
    'https://evil.example/',
    '//evil.example/x',
    '/\\evil.example',
    'data:text/html,x',
    '/api/catalog/entities',
    '/x/../api/catalog/entities',
    '/.//evil.example',
    'catalog',
  ])('does not open %s', async path => {
    const ctx = context();
    expect(await callTool(openPage, { path }, ctx)).toHaveProperty('error');
    expect(ctx.navigate).not.toHaveBeenCalled();
  });

  it('opens pages of the portal and forms with their values', async () => {
    const ctx = context();
    await callTool(openPage, { path: '/catalog?filters[kind]=api#a' }, ctx);
    await callTool(
      fillTemplateForm,
      { templateRef: 'event-notes', values: { year: 2027, x: 'a&b' } },
      ctx,
    );
    const [[page], [form]] = ctx.navigate.mock.calls;
    expect(page).toBe('/catalog?filters[kind]=api#a');
    const url = new URL(form, 'http://x');
    expect(url.pathname).toBe('/create/templates/default/event-notes');
    expect(JSON.parse(url.searchParams.get('formData')!)).toEqual({
      year: 2027,
      x: 'a&b',
    });
  });

  it('reads the page without the assistant in it', () => {
    document.body.innerHTML = `<main><h1>제목</h1><a href="/catalog">카탈로그</a><a href="https://x.example">밖</a>
      <input value="typed"><script>code()</script></main><div data-portal-assistant><p>대화</p></div>`;
    const page = readPage(document);
    expect(page.text).toContain('제목');
    expect(page.text).not.toMatch(/대화|code|typed/);
    expect(page.links).toEqual([{ path: '/catalog', label: '카탈로그' }]);

    // A page without a main part is read as a whole, and the assistant is in it.
    document.body.innerHTML =
      '<h1>제목</h1><div data-portal-assistant><p>대화</p><a href="/settings">설정</a></div>';
    expect(readPage(document)).toMatchObject({ text: '제목', links: [] });
  });

  it('puts nothing into an address once internal documents were read', async () => {
    const ctx = context();
    ctx.conversation.internal = true;
    expect(await callTool(openPage, { path: '/catalog' }, ctx)).toHaveProperty(
      'error',
    );
    expect(
      await callTool(
        fillTemplateForm,
        { templateRef: 'template:default/x', values: { name: 'excerpt' } },
        ctx,
      ),
    ).toHaveProperty('error');
    expect(ctx.navigate).not.toHaveBeenCalled();
  });

  it('answers wrong arguments and failures instead of throwing', async () => {
    const tool = defineAssistantTool({
      name: 't',
      description: '',
      parameters: z.object({ n: z.number() }),
      handler: async ({ n }) => {
        if (n > 1) throw new Error('too many');
        return undefined;
      },
    });
    expect(await callTool(tool, { n: 'x' }, context())).toHaveProperty('error');
    expect(await callTool(tool, { n: 2 }, context())).toEqual({
      error: 'too many',
    });
    expect(await callTool(tool, { n: 1 }, context())).toEqual({ done: true });
  });
});

describe('confirm dialog', () => {
  it('approves only once the name is typed, and asks one thing at a time', async () => {
    let confirm!: ReturnType<typeof useConfirm>['confirm'];
    let declineAll!: () => void;
    const Host = () => {
      const c = useConfirm();
      confirm = c.confirm;
      declineAll = c.declineAll;
      return c.dialog;
    };
    render(
      <TestApiProvider apis={[mockApis.translation(), mockApis.error()]}>
        <Host />
      </TestApiProvider>,
    );
    let first!: Promise<any>;
    let second!: Promise<any>;
    act(() => {
      first = confirm({
        title: '삭제할까요',
        confirmLabel: '삭제',
        typeToConfirm: 'o/r',
      });
      second = confirm({ title: '다음 질문', confirmLabel: '확인' });
    });
    expect(screen.queryByText('다음 질문')).not.toBeInTheDocument();
    const approve = await screen.findByRole('button', { name: '삭제' });
    expect(approve).toBeDisabled();
    await userEvent.type(screen.getByRole('textbox'), 'o/r');
    expect(approve).toBeEnabled();
    await userEvent.click(approve);
    expect(await first).toEqual({ confirmed: true, typed: 'o/r' });

    await screen.findByText('다음 질문');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect((await second).confirmed).toBe(false);

    let waiting!: Promise<any>[];
    act(() => {
      waiting = ['a', 'b'].map(title => confirm({ title, confirmLabel: '예' }));
    });
    act(() => declineAll());
    expect((await Promise.all(waiting)).map(r => r.confirmed)).toEqual([
      false,
      false,
    ]);
  });
});

it('takes the language of a generated screen from the screen', () => {
  expect(languageOf('<main lang="en"><h2>개발자 포털</h2></main>')).toBe('en');
  expect(languageOf('<h2>GitHub 활동</h2>')).toBe('ko');
  expect(languageOf('<h2 class="제목">Activity</h2>')).toBe('en');
});
