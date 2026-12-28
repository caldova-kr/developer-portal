import { createFrontendModule } from '@backstage/frontend-plugin-api';
import {
  createFormField,
  FormFieldBlueprint,
} from '@backstage/plugin-scaffolder-react/alpha';

const repoOwnerField = FormFieldBlueprint.make({
  name: 'repo-owner',
  params: {
    field: () =>
      import('./RepoOwnerField').then(m =>
        createFormField({
          name: 'RepoOwner',
          component: m.RepoOwnerField as any,
        }),
      ),
  },
});

export const repoOwnerModule = createFrontendModule({
  pluginId: 'scaffolder',
  extensions: [repoOwnerField],
});
