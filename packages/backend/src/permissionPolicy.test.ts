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
});
