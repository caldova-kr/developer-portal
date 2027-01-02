import { scaffoldedFrom } from './scaffoldedFrom';

it('tells both sides which template something was made from', async () => {
  const relations = async (template?: unknown) => {
    const emit = jest.fn();
    const entity: any = {
      apiVersion: 'v1',
      kind: 'Component',
      metadata: { name: 'notes', namespace: 'team' },
      spec: { scaffoldedFrom: template },
    };
    await scaffoldedFrom.postProcessEntity!(entity, {} as any, emit, {} as any);
    return emit.mock.calls.map(([{ relation }]) => relation);
  };
  const notes = { kind: 'Component', namespace: 'team', name: 'notes' };
  const starter = { kind: 'template', namespace: 'default', name: 'starter' };
  expect(await relations('template:default/starter')).toEqual([
    { source: notes, type: 'scaffoldedFrom', target: starter },
    { source: starter, type: 'scaffolderOf', target: notes },
  ]);
  expect(await relations('starter')).toMatchObject([
    { target: { kind: 'Template', namespace: 'team' } },
    {},
  ]);
  expect(await relations('not a ref:/')).toEqual([]);
  expect(await relations()).toEqual([]);
});
