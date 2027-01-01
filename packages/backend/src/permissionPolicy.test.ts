import {
  catalogEntityDeletePermission,
  catalogEntityReadPermission,
} from '@backstage/plugin-catalog-common/alpha';
import { PortalPolicy } from './permissionPolicy';

describe('PortalPolicy', () => {
  it('never lets a template or its location be deleted', async () => {
    const policy = new PortalPolicy();
    expect(
      await policy.handle({ permission: catalogEntityDeletePermission }),
    ).toMatchObject({
      result: 'CONDITIONAL',
      conditions: {
        not: {
          rule: 'IS_ENTITY_KIND',
          params: { kinds: ['Template', 'Location'] },
        },
      },
    });
    expect(
      await policy.handle({ permission: catalogEntityReadPermission }),
    ).toEqual({ result: 'ALLOW' });
  });

  it('lets everyone use the assistant and nobody change it', async () => {
    const policy = new PortalPolicy();
    const decide = (name: string) =>
      policy.handle({ permission: { type: 'basic', name, attributes: {} } });
    expect(await decide('assistant.use')).toEqual({ result: 'ALLOW' });
    expect(await decide('assistant.manage')).toEqual({ result: 'DENY' });
  });
});
