import { SignInPage } from '@backstage/core-components';
import {
  createFrontendModule,
  githubAuthApiRef,
} from '@backstage/frontend-plugin-api';
import { SignInPageBlueprint } from '@backstage/plugin-app-react';
import { SITE_NAME } from '../brand/Logo';

const signInPage = SignInPageBlueprint.make({
  params: {
    loader: async () => props =>
      (
        <SignInPage
          {...props}
          title={`${SITE_NAME} 포털`}
          align="center"
          provider={{
            id: 'github-auth-provider',
            title: 'GitHub',
            message: 'caldova-kr 조직 멤버만 로그인할 수 있습니다.',
            apiRef: githubAuthApiRef,
          }}
        />
      ),
  },
});

export const signInModule = createFrontendModule({
  pluginId: 'app',
  extensions: [signInPage],
});
