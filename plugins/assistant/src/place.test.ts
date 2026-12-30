import { mockApis } from '@backstage/frontend-test-utils';
import { placeOf as placeIn, suggestionsFor } from './place';
import { screenResults } from './screenResults';
import { assistantTranslationRef } from './translation';

const { t } = mockApis.translation().getTranslation(assistantTranslationRef);
const placeOf = (path: string, search = '') => placeIn(path, search, t);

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
    expect(placeOf('/create/tasks/1').label).toBe('Template run');
    expect(placeOf('/catalog', '?a=1')).toEqual({
      path: '/catalog?a=1',
      label: 'Catalog',
    });
    expect(placeOf('/catalog/default/component/%E0%A4%A').label).toBe(
      '%E0%A4%A',
    );
  });

  it('suggests what fits the page', () => {
    const titles = (path: string) =>
      suggestionsFor(placeOf(path), t).map(s => s.title);
    expect(titles('/')).toContain('The portal at a glance');
    expect(titles('/catalog/default/template/x')).toContain(
      'Use this template',
    );
    expect(titles('/catalog/default/component/x')).toContain('How it is doing');
    const [first] = suggestionsFor(placeOf('/catalog/default/api/data'), t);
    expect(first.message).toContain('the API data');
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
