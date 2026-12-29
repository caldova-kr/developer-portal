import { placeOf, suggestionsFor } from './place';
import { screenResults } from './screenResults';

describe('placeOf', () => {
  it('knows what is shown from the address', () => {
    expect(placeOf('/catalog/default/api/session%20data/definition')).toEqual({
      path: '/catalog/default/api/session%20data/definition',
      label: 'session data',
      entityRef: 'api:default/session data',
    });
    expect(placeOf('/create/templates/default/event-notes').entityRef).toBe(
      'template:default/event-notes',
    );
    expect(placeOf('/create/tasks/1').label).toBe('템플릿 실행 기록');
    expect(placeOf('/catalog', '?a=1')).toEqual({
      path: '/catalog?a=1',
      label: '카탈로그',
    });
    expect(placeOf('/catalog/default/component/%E0%A4%A').label).toBe(
      '%E0%A4%A',
    );
  });

  it('suggests what fits the page', () => {
    const titles = (path: string) =>
      suggestionsFor(placeOf(path)).map(s => s.title);
    expect(titles('/')).toContain('포털을 한눈에');
    expect(titles('/catalog/default/template/x')).toContain(
      '이 템플릿으로 만들기',
    );
    expect(titles('/catalog/default/component/x')).toContain('요즘 어떤가');
  });
});

describe('screenResults', () => {
  it('keeps the results of two screens apart', async () => {
    screenResults.fail('a', 'A is broken');
    screenResults.settle('b');
    screenResults.settle('a');
    expect(await screenResults.wait('b')).toEqual([]);
    expect(await screenResults.wait('a')).toEqual(['A is broken']);
  });

  it('does not call a screen that never reported a success', async () => {
    expect(await screenResults.wait('c', 50)).toBe('unknown');
  });
});
